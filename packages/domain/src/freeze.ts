import {addDaysISO, compareISODate, type ISODate} from './dates';
import {daysUntil, isFrozen, type Membership} from './members';

/** Quick choices in the Freeze sheet; any whole number up to MAX_FREEZE_DAYS is allowed. */
export const FREEZE_PRESETS = [7, 15, 30] as const;
export const MAX_FREEZE_DAYS = 90;

type FreezeFields = Pick<Membership, 'startDate' | 'endDate' | 'freezeDays' | 'frozenFrom' | 'frozenUntil'>;

/** The new freeze values for a package, plus how many days later packages must move. */
export type FreezeChange = {
  endDate: ISODate;
  freezeDays: number;
  frozenFrom: ISODate | null;
  frozenUntil: ISODate | null;
  /** Days to move every later (already renewed) package by; negative moves them earlier. */
  shiftDays: number;
};

export function isValidFreezeDays(days: number): boolean {
  return Number.isInteger(days) && days >= 1 && days <= MAX_FREEZE_DAYS;
}

/** A package can be paused only while it is running today and not already paused. */
export function canFreeze(membership: FreezeFields, todayDate: ISODate): boolean {
  return (
    compareISODate(membership.startDate, todayDate) <= 0 &&
    compareISODate(todayDate, membership.endDate) <= 0 &&
    !isFrozen(membership, todayDate)
  );
}

/**
 * Pause from today for `days` days: the member keeps every paid day, so the end
 * date moves out by the same number of days.
 */
export function planFreeze(membership: FreezeFields, days: number, todayDate: ISODate): FreezeChange {
  if (!isValidFreezeDays(days)) throw new RangeError(`Freeze days must be 1–${MAX_FREEZE_DAYS}`);
  if (!canFreeze(membership, todayDate)) throw new RangeError('This package cannot be frozen today');
  return {
    endDate: addDaysISO(membership.endDate, days),
    freezeDays: membership.freezeDays + days,
    frozenFrom: todayDate,
    frozenUntil: addDaysISO(todayDate, days - 1),
    shiftDays: days,
  };
}

/**
 * Member is back early: today is a training day again, so the unused frozen days
 * (today through the planned last frozen day) come off the end date.
 * Resuming on the first frozen day cancels the freeze completely.
 */
export function planResume(membership: FreezeFields, todayDate: ISODate): FreezeChange {
  if (!isFrozen(membership, todayDate) || membership.frozenFrom === null || membership.frozenUntil === null) {
    throw new RangeError('This package is not frozen today');
  }
  const unused = daysUntil(membership.frozenUntil, todayDate) + 1;
  const cancelled = compareISODate(todayDate, membership.frozenFrom) === 0;
  return {
    endDate: addDaysISO(membership.endDate, -unused),
    freezeDays: membership.freezeDays - unused,
    frozenFrom: cancelled ? null : membership.frozenFrom,
    frozenUntil: cancelled ? null : addDaysISO(todayDate, -1),
    shiftDays: -unused,
  };
}

/** Moves a later package's dates by the freeze change. */
export function shiftPeriod<T extends Pick<Membership, 'startDate' | 'endDate'>>(period: T, days: number): T {
  return {...period, startDate: addDaysISO(period.startDate, days), endDate: addDaysISO(period.endDate, days)};
}
