import {daysBetween, monthOf, type ISODate} from './dates.ts';
import type {Db} from './db.ts';

/**
 * Read-only views of one gym's data (src/gym/schema.ts, rows with that gym_id) for the CMS.
 * Status and dues follow the app's rules in packages/domain/src/members.ts.
 */
type Scalar = string | number | null;

export const EXPIRING_WITHIN_DAYS = 3;
export type MemberStatus = 'active' | 'expiring' | 'expired' | 'frozen' | 'none';

export const packageLabel = (name: Scalar, months: Scalar) =>
  typeof name === 'string' && name.trim() ? name.trim() : `${months} month${Number(months) === 1 ? '' : 's'}`;

type MembershipRow = {
  id: number; member_id: number; package_name: string | null; months: number; fee_amount: number;
  start_date: string; end_date: string; frozen_from: string | null; frozen_until: string | null; paid: number;
};

export type MemberSummary = {
  id: number; name: string; mobile: string; gender: string; joinedOn: string; archived: boolean;
  packageLabel: string | null; endDate: string | null; daysLeft: number | null; status: MemberStatus; due: number;
};

export async function memberSummaries(db: Db, gymId: number, todayDate: ISODate): Promise<MemberSummary[]> {
  const members = await db.all<{id: number; name: string; mobile: string; gender: string; joined_on: string; is_archived: number}>(
    'SELECT id, name, mobile, gender, joined_on, is_archived FROM members WHERE gym_id = ? ORDER BY LOWER(name), id',
    [gymId],
  );
  const memberships = await db.all<MembershipRow>(
    `SELECT ms.id, ms.member_id, ms.package_name, ms.months, ms.fee_amount, ms.start_date, ms.end_date, ms.frozen_from, ms.frozen_until,
        COALESCE((SELECT SUM(p.amount) FROM payments p WHERE p.gym_id = ms.gym_id AND p.membership_id = ms.id), 0) AS paid
      FROM memberships ms WHERE ms.gym_id = ?`,
    [gymId],
  );
  const byMember = new Map<number, MembershipRow[]>();
  for (const ms of memberships) byMember.set(ms.member_id, [...(byMember.get(ms.member_id) ?? []), ms]);

  return members.map(member => {
    const list = byMember.get(member.id) ?? [];
    const base = {
      id: member.id, name: member.name, mobile: member.mobile, gender: member.gender, joinedOn: member.joined_on,
      archived: Number(member.is_archived) === 1,
    };
    if (list.length === 0) return {...base, packageLabel: null, endDate: null, daysLeft: null, status: 'none' as const, due: 0};
    const end = list.reduce((latest, ms) => (ms.end_date > latest ? ms.end_date : latest), list[0]!.end_date);
    const covering = list.filter(ms => ms.start_date <= todayDate && todayDate <= ms.end_date);
    const current = (covering.length ? covering : list).reduce((a, b) => (b.start_date > a.start_date ? b : a));
    const frozen = current.frozen_from !== null && current.frozen_until !== null &&
      current.frozen_from <= todayDate && todayDate <= current.frozen_until;
    const daysLeft = daysBetween(todayDate, end);
    const status: MemberStatus = frozen ? 'frozen' : daysLeft < 0 ? 'expired' : daysLeft <= EXPIRING_WITHIN_DAYS ? 'expiring' : 'active';
    const due = list.reduce((sum, ms) => sum + Math.max(0, Number(ms.fee_amount) - Number(ms.paid)), 0);
    return {...base, packageLabel: packageLabel(current.package_name, current.months), endDate: end, daysLeft, status, due};
  });
}

export type GymStats = {
  members: number; active: number; expiring: number; expired: number; frozen: number; dues: number;
  newJoins: number; collection: number; expenses: number; profit: number; month: string;
};

/** Dashboard numbers for one gym; archived members are left out, like in the app. */
export async function gymStats(db: Db, gymId: number, todayDate: ISODate): Promise<GymStats> {
  const month = monthOf(todayDate);
  const list = (await memberSummaries(db, gymId, todayDate)).filter(member => !member.archived);
  const count = (status: MemberStatus) => list.filter(member => member.status === status).length;
  const sum = async (sql: string) => Number((await db.get<{total: number | null}>(sql, [gymId, `${month}-%`]))?.total ?? 0);
  const collection = await sum('SELECT SUM(amount) AS total FROM payments WHERE gym_id = ? AND paid_on LIKE ?');
  const expenses = await sum('SELECT SUM(amount) AS total FROM expenses WHERE gym_id = ? AND spent_on LIKE ?');
  return {
    members: list.length,
    active: count('active') + count('expiring') + count('frozen'),
    expiring: count('expiring'),
    expired: count('expired'),
    frozen: count('frozen'),
    dues: list.reduce((total, member) => total + member.due, 0),
    newJoins: list.filter(member => monthOf(member.joinedOn) === month).length,
    collection,
    expenses,
    profit: collection - expenses,
    month,
  };
}

export const emptyStats = (todayDate: ISODate): GymStats => ({
  members: 0, active: 0, expiring: 0, expired: 0, frozen: 0, dues: 0, newJoins: 0, collection: 0, expenses: 0, profit: 0,
  month: monthOf(todayDate),
});

export async function paymentsInMonth(db: Db, gymId: number, month: string) {
  const rows = await db.all(
    `SELECT p.id, p.amount, p.mode, p.paid_on AS paidOn, p.note, m.id AS memberId, m.name AS memberName,
        ms.package_name AS packageName, ms.months
      FROM payments p
      LEFT JOIN members m ON m.gym_id = p.gym_id AND m.id = p.member_id
      LEFT JOIN memberships ms ON ms.gym_id = p.gym_id AND ms.id = p.membership_id
      WHERE p.gym_id = ? AND p.paid_on LIKE ? ORDER BY p.paid_on DESC, p.id DESC`,
    [gymId, `${month}-%`],
  );
  return rows.map(row => {
    const {packageName, months, ...rest} = row;
    return {...rest, packageLabel: packageLabel(packageName ?? null, months ?? null)};
  });
}

export const expensesInMonth = (db: Db, gymId: number, month: string) =>
  db.all(
    `SELECT id, category, title, amount, mode, spent_on AS spentOn, note FROM expenses
      WHERE gym_id = ? AND spent_on LIKE ? ORDER BY spent_on DESC, id DESC`,
    [gymId, `${month}-%`],
  );

/** Packages with the fee in effect today for men and women. */
export async function packagesWithFees(db: Db, gymId: number, todayDate: ISODate) {
  const packages = await db.all<{id: number; name: string | null; months: number; is_active: number}>(
    'SELECT id, name, months, is_active FROM packages WHERE gym_id = ? ORDER BY months, id',
    [gymId],
  );
  const fee = async (packageId: number, gender: 'M' | 'F') =>
    (
      await db.get<{amount: number}>(
        `SELECT amount FROM fee_rates WHERE gym_id = ? AND package_id = ? AND gender = ? AND effective_from <= ?
        ORDER BY effective_from DESC, id DESC LIMIT 1`,
        [gymId, packageId, gender, todayDate],
      )
    )?.amount ?? null;
  const sold = async (packageId: number) =>
    Number(
      (await db.get<{count: number}>('SELECT COUNT(*) AS count FROM memberships WHERE gym_id = ? AND package_id = ?', [gymId, packageId]))
        ?.count ?? 0,
    );
  return Promise.all(
    packages.map(async p => ({
      id: p.id,
      label: packageLabel(p.name, p.months),
      months: p.months,
      active: Number(p.is_active) === 1,
      feeMale: await fee(p.id, 'M'),
      feeFemale: await fee(p.id, 'F'),
      sold: await sold(p.id),
    })),
  );
}
