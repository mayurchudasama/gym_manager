import {compareISODate, type ISODate} from './dates';

export type Gender = 'M' | 'F';
export const GENDERS: readonly Gender[] = ['M', 'F'];

export type FeeRate = {
  id: number;
  packageId: number;
  /** Length and name of the package, for labels and sorting. */
  months: number;
  packageName: string | null;
  gender: Gender;
  amount: number;
  effectiveFrom: ISODate;
  reason: string | null;
  createdAt: string;
};

/** docs/SPEC.md §1 — packages and fees seeded on first launch, effective from the install date. */
export const DEFAULT_PACKAGES: readonly {months: number; fees: Record<Gender, number>}[] = [
  {months: 1, fees: {M: 600, F: 700}},
  {months: 3, fees: {M: 1500, F: 1800}},
  {months: 6, fees: {M: 2800, F: 3200}},
  {months: 12, fees: {M: 5200, F: 5600}},
];

/** Later effective date wins; on the same date the later-inserted row (higher id) wins. */
function newerFirst(a: FeeRate, b: FeeRate): number {
  return compareISODate(b.effectiveFrom, a.effectiveFrom) || b.id - a.id;
}

/**
 * Business rule 2: the fee for (package, gender) on a date is the row with the
 * latest effective_from that is on or before that date.
 */
export function findApplicableRate(
  rates: readonly FeeRate[],
  gender: Gender,
  packageId: number,
  onDate: ISODate,
): FeeRate | null {
  let best: FeeRate | null = null;
  for (const rate of rates) {
    if (rate.gender !== gender || rate.packageId !== packageId) continue;
    if (compareISODate(rate.effectiveFrom, onDate) > 0) continue;
    if (!best || newerFirst(rate, best) < 0) best = rate;
  }
  return best;
}

/** The next scheduled change after a date, so the owner sees a fee they set for the future. */
export function findUpcomingRate(
  rates: readonly FeeRate[],
  gender: Gender,
  packageId: number,
  afterDate: ISODate,
): FeeRate | null {
  const future = rates
    .filter(rate => rate.gender === gender && rate.packageId === packageId && compareISODate(rate.effectiveFrom, afterDate) > 0)
    .sort((a, b) => compareISODate(a.effectiveFrom, b.effectiveFrom) || b.id - a.id);
  return future[0] ?? null;
}

export function perMonth(amount: number, months: number): number {
  return Math.round(amount / months);
}

export type FeeChange = {
  rate: FeeRate;
  previousAmount: number;
};

export type FeeChangeGroup = {
  effectiveFrom: ISODate;
  changes: FeeChange[];
};

/**
 * Fee history: every inserted rate compared with the rate it replaced for the
 * same (package, gender). The first (seeded) rate has nothing to compare with
 * and is not a change, so it is left out.
 */
export function buildFeeHistory(rates: readonly FeeRate[], gender: Gender | 'all' = 'all'): FeeChangeGroup[] {
  const chronological = [...rates].sort((a, b) => -newerFirst(a, b));
  const lastAmount = new Map<string, number>();
  const changes: FeeChange[] = [];
  for (const rate of chronological) {
    const key = `${rate.gender}:${rate.packageId}`;
    const previous = lastAmount.get(key);
    if (previous !== undefined && (gender === 'all' || rate.gender === gender)) {
      changes.push({rate, previousAmount: previous});
    }
    lastAmount.set(key, rate.amount);
  }

  const groups = new Map<ISODate, FeeChange[]>();
  for (const change of changes) {
    const list = groups.get(change.rate.effectiveFrom) ?? [];
    list.push(change);
    groups.set(change.rate.effectiveFrom, list);
  }
  const genderOrder = (g: Gender) => (g === 'M' ? 0 : 1);
  return [...groups.entries()]
    .sort(([a], [b]) => compareISODate(b, a))
    .map(([effectiveFrom, list]) => ({
      effectiveFrom,
      changes: list.sort((a, b) => genderOrder(a.rate.gender) - genderOrder(b.rate.gender) || a.rate.months - b.rate.months || a.rate.packageId - b.rate.packageId),
    }));
}

export const MAX_FEE_AMOUNT = 1_000_000;

export type NewFeeInput = {
  gender: Gender;
  packageId: number;
  amount: number;
  effectiveFrom: ISODate;
  reason?: string | null;
};

export type NewFeeError = 'amountInvalid' | 'amountTooLarge' | 'effectiveFromPast';

/** A new fee must be a positive whole-rupee amount and may not start before today. */
export function validateNewFee(input: NewFeeInput, todayDate: ISODate): NewFeeError | null {
  if (!Number.isInteger(input.amount) || input.amount <= 0) return 'amountInvalid';
  if (input.amount > MAX_FEE_AMOUNT) return 'amountTooLarge';
  if (compareISODate(input.effectiveFrom, todayDate) < 0) return 'effectiveFromPast';
  return null;
}
