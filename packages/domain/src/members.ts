import {differenceInCalendarDays} from 'date-fns';

import {compareISODate, parseISODate, type ISODate} from './dates';
import {findApplicableRate, perMonth, type FeeRate, type Gender} from './fees';
import type {GymPackage} from './packages';

export type PaymentMode = 'cash' | 'upi';

export type Member = {
  id: number;
  name: string;
  mobile: string;
  address: string | null;
  gender: Gender;
  joinedOn: ISODate;
};

export type Membership = {
  id: number;
  memberId: number;
  packageId: number;
  /** Copied from the package when sold, so later changes to the package never touch it. */
  packageName: string | null;
  months: number;
  feeAmount: number;
  startDate: ISODate;
  endDate: ISODate;
  status: 'active' | 'frozen' | 'ended';
  /** Sum of payments recorded against this membership. */
  paid: number;
  /** Total days this package has been paused; already added to endDate. */
  freezeDays: number;
  /** The latest freeze window (inclusive), or null if never frozen. */
  frozenFrom: ISODate | null;
  frozenUntil: ISODate | null;
};

export type Payment = {
  id: number;
  membershipId: number;
  amount: number;
  mode: PaymentMode;
  paidOn: ISODate;
};

/** Days before the end date that count as "expiring" (docs/SPEC.md §3, Members: ≤3 days). */
export const EXPIRING_WITHIN_DAYS = 3;

export type MemberStatus = 'active' | 'expiring' | 'expired' | 'frozen';

export function daysUntil(date: ISODate, todayDate: ISODate): number {
  return differenceInCalendarDays(parseISODate(date), parseISODate(todayDate));
}

/** True while today is inside the package's freeze window. */
export function isFrozen(membership: Pick<Membership, 'frozenFrom' | 'frozenUntil'>, todayDate: ISODate): boolean {
  const {frozenFrom, frozenUntil} = membership;
  return (
    frozenFrom !== null &&
    frozenUntil !== null &&
    compareISODate(frozenFrom, todayDate) <= 0 &&
    compareISODate(todayDate, frozenUntil) <= 0
  );
}

/** Status of a package: frozen while paused, otherwise from its end date. */
export function memberStatus(
  membership: Pick<Membership, 'endDate' | 'frozenFrom' | 'frozenUntil'>,
  todayDate: ISODate,
): MemberStatus {
  return isFrozen(membership, todayDate) ? 'frozen' : membershipStatus(membership.endDate, todayDate);
}

/** Derived, never stored: expired after the end date, expiring from 3 days before it through the end date. */
export function membershipStatus(endDate: ISODate, todayDate: ISODate): Exclude<MemberStatus, 'frozen'> {
  const left = daysUntil(endDate, todayDate);
  if (left < 0) return 'expired';
  if (left <= EXPIRING_WITHIN_DAYS) return 'expiring';
  return 'active';
}

/** Business rule 5: dues = membership fee − payments for that membership (never negative). */
export function membershipDue(membership: Pick<Membership, 'feeAmount' | 'paid'>): number {
  return Math.max(0, membership.feeAmount - membership.paid);
}

export function totalDue(memberships: readonly Pick<Membership, 'feeAmount' | 'paid'>[]): number {
  return memberships.reduce((sum, membership) => sum + membershipDue(membership), 0);
}

/**
 * The membership that covers today; if none does (expired, or only a future one),
 * the one with the latest start date.
 */
export function currentMembership<T extends Pick<Membership, 'id' | 'startDate' | 'endDate'>>(
  memberships: readonly T[],
  todayDate: ISODate,
): T | null {
  const sorted = [...memberships].sort((a, b) => compareISODate(b.startDate, a.startDate) || b.id - a.id);
  return (
    sorted.find(m => compareISODate(m.startDate, todayDate) <= 0 && compareISODate(todayDate, m.endDate) <= 0) ??
    sorted[0] ??
    null
  );
}

/** Share of the package already used, 0..1, for the progress bar. */
export function membershipProgress(membership: Pick<Membership, 'startDate' | 'endDate'>, todayDate: ISODate): number {
  const total = daysUntil(membership.endDate, membership.startDate) + 1;
  const used = daysUntil(todayDate, membership.startDate) + 1;
  if (total <= 0) return 1;
  return Math.min(1, Math.max(0, used / total));
}

export type MemberSummary = {
  id: number;
  name: string;
  mobile: string;
  gender: Gender;
  months: number;
  packageName: string | null;
  endDate: ISODate;
  status: MemberStatus;
  daysLeft: number;
  due: number;
  /** Last frozen day while the package is paused, else null. */
  frozenUntil: ISODate | null;
};

/** Last day the member is covered, counting packages already renewed in advance. */
export function coverageEnd(memberships: readonly Pick<Membership, 'endDate'>[]): ISODate | null {
  return memberships.reduce<ISODate | null>(
    (latest, m) => (latest === null || compareISODate(m.endDate, latest) > 0 ? m.endDate : latest),
    null,
  );
}

/**
 * List row for a member. Status and "ends" use the coverage end, so a member who
 * renewed in advance is not shown as expiring; the package shown is the running one.
 */
export function summarizeMember(member: Member, memberships: readonly Membership[], todayDate: ISODate): MemberSummary | null {
  const current = currentMembership(memberships, todayDate);
  const end = coverageEnd(memberships);
  if (!current || end === null) return null;
  return {
    id: member.id,
    name: member.name,
    mobile: member.mobile,
    gender: member.gender,
    months: current.months,
    packageName: current.packageName,
    endDate: end,
    status: isFrozen(current, todayDate) ? 'frozen' : membershipStatus(end, todayDate),
    daysLeft: daysUntil(end, todayDate),
    due: totalDue(memberships),
    frozenUntil: isFrozen(current, todayDate) ? current.frozenUntil : null,
  };
}

export type MemberFilter = 'all' | 'active' | 'expiring' | 'expired' | 'dues';

/** The filter chip a status falls under: a frozen package is still an active member. */
function statusFilter(status: MemberStatus): MemberFilter {
  return status === 'frozen' ? 'active' : status;
}

export function matchesFilter(summary: MemberSummary, filter: MemberFilter): boolean {
  if (filter === 'all') return true;
  if (filter === 'dues') return summary.due > 0;
  return statusFilter(summary.status) === filter;
}

/** Name (case-insensitive) or mobile digits. */
export function matchesSearch(summary: MemberSummary, query: string): boolean {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  const digits = q.replace(/\D/g, '');
  return summary.name.toLowerCase().includes(q) || (digits.length > 0 && summary.mobile.includes(digits));
}

/** Most urgent first: expiring/active by nearest end date, then expired with the most recent first. */
export function sortSummaries(list: readonly MemberSummary[]): MemberSummary[] {
  return [...list].sort((a, b) => {
    const aExpired = a.status === 'expired';
    const bExpired = b.status === 'expired';
    if (aExpired !== bExpired) return aExpired ? 1 : -1;
    const byDate = aExpired ? compareISODate(b.endDate, a.endDate) : compareISODate(a.endDate, b.endDate);
    return byDate || a.name.localeCompare(b.name);
  });
}

export function countByFilter(list: readonly MemberSummary[]): Record<MemberFilter, number> {
  const counts: Record<MemberFilter, number> = {all: list.length, active: 0, expiring: 0, expired: 0, dues: 0};
  for (const summary of list) {
    counts[statusFilter(summary.status)] += 1;
    if (summary.due > 0) counts.dues += 1;
  }
  return counts;
}

export function initials(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return '?';
  const first = [...(words[0] ?? '')];
  const last = [...(words[words.length - 1] ?? '')];
  const letters = words.length === 1 ? first.slice(0, 1) : [first[0] ?? '', last[0] ?? ''];
  return letters.join('').toUpperCase();
}

/**
 * Accepts "98250 12345", "+91 98250 12345", "098250-12345" and returns the
 * 10-digit Indian mobile, or null if it is not one (must start with 6–9).
 */
export function normalizeMobile(input: string): string | null {
  let digits = input.replace(/\D/g, '');
  if (digits.length === 12 && digits.startsWith('91')) digits = digits.slice(2);
  else if (digits.length === 11 && digits.startsWith('0')) digits = digits.slice(1);
  return /^[6-9]\d{9}$/.test(digits) ? digits : null;
}

/** "9825012345" -> "98250 12345" */
export function formatMobile(mobile: string): string {
  return mobile.length === 10 ? `${mobile.slice(0, 5)} ${mobile.slice(5)}` : mobile;
}

/**
 * Business rules 1 + 2: the fee copied into a new membership is the rate in effect
 * on its start date. A start date before the first recorded rate (entering old
 * ledger members) falls back to the earliest rate for that package.
 */
export function rateForStart(
  rates: readonly FeeRate[],
  gender: Gender,
  packageId: number,
  startDate: ISODate,
): FeeRate | null {
  const applicable = findApplicableRate(rates, gender, packageId, startDate);
  if (applicable) return applicable;
  const forPackage = rates.filter(r => r.gender === gender && r.packageId === packageId);
  return forPackage.sort((a, b) => compareISODate(a.effectiveFrom, b.effectiveFrom) || a.id - b.id)[0] ?? null;
}

export type PackageOption = {id: number; months: number; packageName: string | null; amount: number; perMonth: number};

/** The package cards for a gender: packages on sale, priced at the rate that applies on the start date. */
export function packageOptions(
  packages: readonly GymPackage[],
  rates: readonly FeeRate[],
  gender: Gender,
  startDate: ISODate,
): PackageOption[] {
  return packages.flatMap(({id, months, name, isActive}) => {
    const rate = isActive ? rateForStart(rates, gender, id, startDate) : null;
    return rate ? [{id, months, packageName: name, amount: rate.amount, perMonth: perMonth(rate.amount, months)}] : [];
  });
}
