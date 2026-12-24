import {compareISODate, membershipEndDate, type ISODate} from '@gym/domain/dates';
import {planFreeze, planResume, shiftPeriod, type FreezeChange} from '@gym/domain/freeze';
import {currentMembership, rateForStart, totalDue, type Member, type Membership, type PaymentMode} from '@gym/domain/members';
import {allocatePayment, InvalidPaymentError, renewalStartDate, type Allocation} from '@gym/domain/payments';
import type {CollectInput, FreezeInput, RenewInput, RenewResult, ResumeInput} from '@gym/domain/gymCalls';
import {FreezeNotAllowedError, MemberNotFoundError, NoFeeRateError, PaymentExceedsDueError} from '@gym/domain/gymErrors';
import type {SqlDatabase, SqlExecutor} from '../types.ts';
import {listFeeRates} from './feeRatesRepository.ts';
import {MEMBERSHIP_COLUMNS, toMember, toMembership} from './membersRepository.ts';
import {findActivePackage} from './packagesRepository.ts';

async function loadMember(db: SqlExecutor, memberId: number): Promise<{member: Member; memberships: Membership[]}> {
  const memberRow = (
    await db.execute('SELECT id, name, mobile, address, gender, joined_on FROM members WHERE gym_id = ? AND id = ?', [db.gymId, memberId])
  ).rows[0];
  if (!memberRow) throw new MemberNotFoundError();
  const memberships = await db.execute(`SELECT ${MEMBERSHIP_COLUMNS} FROM memberships ms WHERE ms.gym_id = ? AND ms.member_id = ?`, [
    db.gymId,
    memberId,
  ]);
  return {member: toMember(memberRow), memberships: memberships.rows.map(toMembership)};
}

async function insertPayments(
  db: SqlExecutor,
  memberId: number,
  allocations: readonly Allocation[],
  mode: PaymentMode,
  paidOn: ISODate,
): Promise<void> {
  for (const allocation of allocations) {
    await db.execute('INSERT INTO payments (gym_id, member_id, membership_id, amount, mode, paid_on) VALUES (?, ?, ?, ?, ?, ?)', [
      db.gymId,
      memberId,
      allocation.membershipId,
      allocation.amount,
      mode,
      paidOn,
    ]);
  }
}

function allocateOrThrow(memberships: readonly Membership[], amount: number): Allocation[] {
  try {
    return allocatePayment(memberships, amount);
  } catch (error) {
    if (error instanceof InvalidPaymentError) throw new PaymentExceedsDueError(totalDue(memberships));
    throw error;
  }
}

/**
 * Adds the next package and records the money received, in one transaction.
 * Start date follows business rule 4; the fee is the rate in effect on that start
 * date, copied into the row (rules 1 + 2). The amount received clears older dues
 * first, then the new package.
 */
export async function renewMembership(db: SqlDatabase, input: RenewInput): Promise<RenewResult> {
  let result: RenewResult | null = null;
  await db.transaction(async tx => {
    const {member, memberships} = await loadMember(tx, input.memberId);
    const startDate = renewalStartDate(memberships, input.today);
    const pkg = await findActivePackage(tx, input.packageId);
    const rate = pkg && rateForStart(await listFeeRates(tx), member.gender, pkg.id, startDate);
    if (!rate) throw new NoFeeRateError();
    const endDate = membershipEndDate(startDate, pkg.months);

    const maxAmount = totalDue(memberships) + rate.amount;
    if (!Number.isInteger(input.received) || input.received < 0 || input.received > maxAmount) {
      throw new PaymentExceedsDueError(maxAmount);
    }

    const inserted = await tx.execute(
      `INSERT INTO memberships (gym_id, member_id, package_id, package_name, months, fee_amount, fee_rate_id, start_date, end_date)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [tx.gymId, member.id, pkg.id, pkg.name, pkg.months, rate.amount, rate.id, startDate, endDate],
    );
    const membershipId = Number(inserted.insertId);
    const withNew: Membership[] = [
      ...memberships,
      {
        id: membershipId,
        memberId: member.id,
        packageId: pkg.id,
        packageName: pkg.name,
        months: pkg.months,
        feeAmount: rate.amount,
        startDate,
        endDate,
        status: 'active',
        paid: 0,
        freezeDays: 0,
        frozenFrom: null,
        frozenUntil: null,
      },
    ];
    if (input.received > 0) {
      await insertPayments(tx, member.id, allocateOrThrow(withNew, input.received), input.mode, input.today);
    }
    result = {membershipId, startDate, endDate, feeAmount: rate.amount, dueAfter: maxAmount - input.received};
  });
  if (!result) throw new Error('Renewal did not complete');
  return result;
}


/** Records a payment against the member's dues, oldest package first. Returns the due left. */
export async function collectPayment(db: SqlDatabase, input: CollectInput): Promise<number> {
  let dueAfter = 0;
  await db.transaction(async tx => {
    const {member, memberships} = await loadMember(tx, input.memberId);
    const due = totalDue(memberships);
    await insertPayments(tx, member.id, allocateOrThrow(memberships, input.amount), input.mode, input.today);
    dueAfter = due - input.amount;
  });
  return dueAfter;
}

async function applyFreezeChange(
  db: SqlExecutor,
  memberships: readonly Membership[],
  target: Membership,
  change: FreezeChange,
): Promise<void> {
  await db.execute(
    'UPDATE memberships SET end_date = ?, freeze_days = ?, frozen_from = ?, frozen_until = ? WHERE gym_id = ? AND id = ?',
    [change.endDate, change.freezeDays, change.frozenFrom, change.frozenUntil, db.gymId, target.id],
  );
  // Packages already renewed in advance start the day after this one ends, so they move with it.
  for (const later of memberships) {
    if (later.id === target.id || compareISODate(later.startDate, target.endDate) <= 0) continue;
    const moved = shiftPeriod(later, change.shiftDays);
    await db.execute('UPDATE memberships SET start_date = ?, end_date = ? WHERE gym_id = ? AND id = ?', [
      moved.startDate,
      moved.endDate,
      db.gymId,
      later.id,
    ]);
  }
}

async function runningMembership(db: SqlExecutor, memberId: number, todayDate: ISODate) {
  const {memberships} = await loadMember(db, memberId);
  const current = currentMembership(memberships, todayDate);
  if (!current) throw new FreezeNotAllowedError();
  return {memberships, current};
}

/** Pauses the running package from today; its end date (and any later package) moves out by `days`. */
export async function freezeMembership(
  db: SqlDatabase,
  input: FreezeInput,
): Promise<ISODate> {
  let newEnd = input.today;
  await db.transaction(async tx => {
    const {memberships, current} = await runningMembership(tx, input.memberId, input.today);
    let change: FreezeChange;
    try {
      change = planFreeze(current, input.days, input.today);
    } catch {
      throw new FreezeNotAllowedError();
    }
    await applyFreezeChange(tx, memberships, current, change);
    newEnd = change.endDate;
  });
  return newEnd;
}

/** Ends a freeze early: the member trains again from today and unused frozen days come off the end date. */
export async function resumeMembership(db: SqlDatabase, input: ResumeInput): Promise<ISODate> {
  let newEnd = input.today;
  await db.transaction(async tx => {
    const {memberships, current} = await runningMembership(tx, input.memberId, input.today);
    let change: FreezeChange;
    try {
      change = planResume(current, input.today);
    } catch {
      throw new FreezeNotAllowedError();
    }
    await applyFreezeChange(tx, memberships, current, change);
    newEnd = change.endDate;
  });
  return newEnd;
}
