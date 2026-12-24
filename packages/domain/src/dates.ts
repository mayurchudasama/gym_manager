import {addDays, addMonths, format, isValid, parse} from 'date-fns';

/** Calendar dates are stored as 'yyyy-MM-dd' strings in local time. */
export type ISODate = string;

const ISO_FORMAT = 'yyyy-MM-dd';

export function toISODate(date: Date): ISODate {
  return format(date, ISO_FORMAT);
}

export function parseISODate(value: ISODate): Date {
  const parsed = parse(value, ISO_FORMAT, new Date(2000, 0, 1));
  if (!isValid(parsed) || toISODate(parsed) !== value) {
    throw new Error(`Invalid ISO date: ${value}`);
  }
  return parsed;
}

export function isISODate(value: string): boolean {
  try {
    parseISODate(value);
    return true;
  } catch {
    return false;
  }
}

export function today(now: Date = new Date()): ISODate {
  return toISODate(now);
}

export function addDaysISO(date: ISODate, days: number): ISODate {
  return toISODate(addDays(parseISODate(date), days));
}

/** `date` moved by whole calendar months. */
export function addMonthsISO(date: ISODate, months: number): ISODate {
  return toISODate(addMonths(parseISODate(date), months));
}

/**
 * Business rule 3: end date = start date + N calendar months − 1 day.
 * Uses date-fns addMonths, which clamps to the last day of shorter months
 * (31 Jan + 1 month = 28/29 Feb), never 30-day arithmetic.
 */
export function membershipEndDate(start: ISODate, months: number): ISODate {
  return toISODate(addDays(addMonths(parseISODate(start), months), -1));
}

/** e.g. "15 Dec 2026" — matches the mockups. Month names stay English (date-fns default locale). */
export function formatDisplayDate(date: ISODate): string {
  return format(parseISODate(date), 'd MMM yyyy');
}

/** "2 Aug" within the same year as `reference`, otherwise "2 Aug 2027". */
export function formatShortDate(date: ISODate, reference: ISODate): string {
  const sameYear = date.slice(0, 4) === reference.slice(0, 4);
  return format(parseISODate(date), sameYear ? 'd MMM' : 'd MMM yyyy');
}

/** "15 Sep – 14 Dec 2026", or "15 Dec 2026 – 14 Mar 2027" across years. */
export function formatDateRange(start: ISODate, end: ISODate): string {
  const sameYear = start.slice(0, 4) === end.slice(0, 4);
  return `${format(parseISODate(start), sameYear ? 'd MMM' : 'd MMM yyyy')} – ${formatDisplayDate(end)}`;
}

/** "May 2026" */
export function formatMonthYear(date: ISODate): string {
  return format(parseISODate(date), 'MMM yyyy');
}

/** ISO dates compare correctly as strings. */
export function compareISODate(a: ISODate, b: ISODate): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

/** "2026-12-18" → "2026-12" */
export function monthKey(date: ISODate): string {
  return date.slice(0, 7);
}

/** First day of the month that `date` is in. */
export function firstOfMonth(date: ISODate): ISODate {
  return `${monthKey(date)}-01`;
}

/** First days of the last `count` months up to and including this one, oldest first. */
export function recentMonthStarts(todayDate: ISODate, count: number): ISODate[] {
  const thisMonth = parseISODate(firstOfMonth(todayDate));
  return Array.from({length: count}, (_, i) => toISODate(addMonths(thisMonth, i - (count - 1))));
}

/** "Dec" */
export function formatMonthShort(date: ISODate): string {
  return format(parseISODate(date), 'MMM');
}

/** "Monday, 14 Dec" (dashboard header) */
export function formatWeekdayDate(date: ISODate): string {
  return format(parseISODate(date), 'EEEE, d MMM');
}
