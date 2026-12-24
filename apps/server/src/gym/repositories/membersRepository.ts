import {compareISODate, membershipEndDate, type ISODate} from '@gym/domain/dates';
import type {Gender} from '@gym/domain/fees';
import {rateForStart, type Member, type Membership, type Payment, type PaymentMode} from '@gym/domain/members';
import type {MemberDetail, MemberUpdate, MemberWithMemberships, NewMemberInput} from '@gym/domain/gymCalls';
import {DuplicateMobileError, NoFeeRateError, PaymentExceedsFeeError} from '@gym/domain/gymErrors';
import type {SqlDatabase, SqlExecutor, SqlRow} from '../types.ts';
import {listFeeRates} from './feeRatesRepository.ts';
import {findActivePackage} from './packagesRepository.ts';

function gender(value: unknown): Gender {
  if (value !== 'M' && value !== 'F') throw new Error(`Corrupt gender ${String(value)}`);
  return value;
}

export const toMember = (row: SqlRow): Member => ({
  id: Number(row.id),
  name: String(row.name),
  mobile: String(row.mobile),
  address: row.address == null ? null : String(row.address),
  gender: gender(row.gender),
  joinedOn: String(row.joined_on),
});

export const toMembership = (row: SqlRow): Membership => ({
  id: Number(row.id),
  memberId: Number(row.member_id),
  packageId: Number(row.package_id),
  packageName: row.package_name == null ? null : String(row.package_name),
  months: Number(row.months),
  feeAmount: Number(row.fee_amount),
  startDate: String(row.start_date),
  endDate: String(row.end_date),
  status: String(row.status) as Membership['status'],
  paid: Number(row.paid ?? 0),
  freezeDays: Number(row.freeze_days ?? 0),
  frozenFrom: row.frozen_from == null ? null : String(row.frozen_from),
  frozenUntil: row.frozen_until == null ? null : String(row.frozen_until),
});

export const toPayment = (row: SqlRow): Payment => ({
  id: Number(row.id),
  membershipId: Number(row.membership_id),
  amount: Number(row.amount),
  mode: String(row.mode) === 'upi' ? 'upi' : 'cash',
  paidOn: String(row.paid_on),
});

export const MEMBERSHIP_COLUMNS = `ms.id, ms.member_id, ms.package_id, ms.package_name, ms.months, ms.fee_amount, ms.start_date, ms.end_date, ms.status,
  ms.freeze_days, ms.frozen_from, ms.frozen_until,
  (SELECT COALESCE(SUM(p.amount), 0) FROM payments p WHERE p.gym_id = ms.gym_id AND p.membership_id = ms.id) AS paid`;

export async function findMemberByMobile(db: SqlExecutor, mobile: string): Promise<{id: number; name: string} | null> {
  const result = await db.execute('SELECT id, name FROM members WHERE gym_id = ? AND mobile = ?', [db.gymId, mobile]);
  const row = result.rows[0];
  return row ? {id: Number(row.id), name: String(row.name)} : null;
}

/**
 * Adds a member, their first membership and the first payment in one transaction.
 * The package's name and length are copied, and the fee is copied from the rate in effect on the start date (business rule 1)
 * and never recomputed afterwards.
 */
export async function createMember(db: SqlDatabase, input: NewMemberInput): Promise<number> {
  let memberId = 0;
  await db.transaction(async tx => {
    const existing = await findMemberByMobile(tx, input.mobile);
    if (existing) throw new DuplicateMobileError(existing.id, existing.name);

    const pkg = await findActivePackage(tx, input.packageId);
    const rate = pkg && rateForStart(await listFeeRates(tx), input.gender, pkg.id, input.startDate);
    if (!rate) throw new NoFeeRateError();
    if (!Number.isInteger(input.paidNow) || input.paidNow < 0 || input.paidNow > rate.amount) throw new PaymentExceedsFeeError();

    const member = await tx.execute(
      'INSERT INTO members (gym_id, name, mobile, address, gender, joined_on) VALUES (?, ?, ?, ?, ?, ?)',
      [tx.gymId, input.name.trim(), input.mobile, input.address?.trim() || null, input.gender, input.startDate],
    );
    memberId = Number(member.insertId);

    const membership = await tx.execute(
      `INSERT INTO memberships (gym_id, member_id, package_id, package_name, months, fee_amount, fee_rate_id, start_date, end_date)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [tx.gymId, memberId, pkg.id, pkg.name, pkg.months, rate.amount, rate.id, input.startDate, membershipEndDate(input.startDate, pkg.months)],
    );

    if (input.paidNow > 0) {
      // Entering an old ledger member: the money was received on the start date, not today.
      const paidOn = compareISODate(input.startDate, input.today) < 0 ? input.startDate : input.today;
      await tx.execute('INSERT INTO payments (gym_id, member_id, membership_id, amount, mode, paid_on) VALUES (?, ?, ?, ?, ?, ?)', [
        tx.gymId,
        memberId,
        Number(membership.insertId),
        input.paidNow,
        input.mode,
        paidOn,
      ]);
    }
  });
  return memberId;
}


/** Changes personal details only; packages keep the fee they were saved with (business rule 1). */
export async function updateMember(db: SqlDatabase, input: MemberUpdate): Promise<void> {
  await db.transaction(async tx => {
    const existing = await findMemberByMobile(tx, input.mobile);
    if (existing && existing.id !== input.id) throw new DuplicateMobileError(existing.id, existing.name);
    await tx.execute(
      'UPDATE members SET name = ?, mobile = ?, address = ?, gender = ?, updated_at = ? WHERE gym_id = ? AND id = ?',
      [input.name.trim(), input.mobile, input.address?.trim() || null, input.gender, new Date().toISOString(), tx.gymId, input.id],
    );
  });
}


export async function listMembersWithMemberships(db: SqlExecutor): Promise<MemberWithMemberships[]> {
  const members = await db.execute(
    'SELECT id, name, mobile, address, gender, joined_on FROM members WHERE gym_id = ? AND is_archived = 0 ORDER BY LOWER(name), id',
    [db.gymId],
  );
  const memberships = await db.execute(
    `SELECT ${MEMBERSHIP_COLUMNS} FROM memberships ms JOIN members m ON m.gym_id = ms.gym_id AND m.id = ms.member_id
     WHERE ms.gym_id = ? AND m.is_archived = 0`,
    [db.gymId],
  );
  const byMember = new Map<number, Membership[]>();
  for (const row of memberships.rows) {
    const membership = toMembership(row);
    const list = byMember.get(membership.memberId) ?? [];
    list.push(membership);
    byMember.set(membership.memberId, list);
  }
  return members.rows.map(row => {
    const member = toMember(row);
    return {member, memberships: byMember.get(member.id) ?? []};
  });
}


export async function getMemberDetail(db: SqlExecutor, memberId: number): Promise<MemberDetail | null> {
  const memberResult = await db.execute('SELECT id, name, mobile, address, gender, joined_on FROM members WHERE gym_id = ? AND id = ?', [
    db.gymId,
    memberId,
  ]);
  const row = memberResult.rows[0];
  if (!row) return null;
  const memberships = await db.execute(
    `SELECT ${MEMBERSHIP_COLUMNS} FROM memberships ms WHERE ms.gym_id = ? AND ms.member_id = ? ORDER BY ms.start_date DESC, ms.id DESC`,
    [db.gymId, memberId],
  );
  const payments = await db.execute(
    'SELECT id, membership_id, amount, mode, paid_on FROM payments WHERE gym_id = ? AND member_id = ? ORDER BY paid_on DESC, id DESC',
    [db.gymId, memberId],
  );
  return {member: toMember(row), memberships: memberships.rows.map(toMembership), payments: payments.rows.map(toPayment)};
}
