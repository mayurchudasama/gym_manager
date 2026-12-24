import {addDaysISO, compareISODate, type ISODate} from './dates';
import {coverageEnd, membershipDue, type Membership} from './members';

export type DueItem = Pick<Membership, 'id' | 'startDate' | 'feeAmount' | 'paid'>;
export type Allocation = {membershipId: number; amount: number};

export class InvalidPaymentError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'InvalidPaymentError';
  }
}

/**
 * Splits one amount received across packages with dues, oldest package first,
 * so earlier dues are cleared before later ones (business rule 5 keeps dues per package).
 * Throws if the amount is not a whole positive number or is more than the total due.
 */
export function allocatePayment(items: readonly DueItem[], amount: number): Allocation[] {
  if (!Number.isInteger(amount) || amount <= 0) throw new InvalidPaymentError('Amount must be a positive whole number');
  const ordered = [...items].sort((a, b) => compareISODate(a.startDate, b.startDate) || a.id - b.id);
  const allocations: Allocation[] = [];
  let left = amount;
  for (const item of ordered) {
    if (left === 0) break;
    const take = Math.min(left, membershipDue(item));
    if (take > 0) {
      allocations.push({membershipId: item.id, amount: take});
      left -= take;
    }
  }
  if (left > 0) throw new InvalidPaymentError('Amount is more than the total due');
  return allocations;
}

/**
 * Business rule 4: a renewal starts the day after the latest package ends,
 * or today if that package has already ended (or there is none).
 */
export function renewalStartDate(memberships: readonly Pick<Membership, 'endDate'>[], todayDate: ISODate): ISODate {
  const latestEnd = coverageEnd(memberships);
  if (latestEnd === null) return todayDate;
  const next = addDaysISO(latestEnd, 1);
  return compareISODate(next, todayDate) < 0 ? todayDate : next;
}
