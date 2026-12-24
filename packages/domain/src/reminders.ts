import {format} from 'date-fns';

import {buildDashboard, type DashboardItem} from './dashboard';
import {addDaysISO, parseISODate, today, type ISODate} from './dates';

/** CLAUDE.md: one summary a day for the next 30 days (iOS keeps at most 64 pending notifications). */
export const SUMMARY_DAYS = 30;

/** Time of day as 24-hour "HH:mm". */
export type TimeOfDay = string;
export const DEFAULT_REMINDER_TIME: TimeOfDay = '08:00';

export function isTimeOfDay(value: string): boolean {
  return /^([01]\d|2[0-3]):[0-5]\d$/.test(value);
}

/** The local moment of `time` on `date`. */
export function atTime(date: ISODate, time: TimeOfDay): Date {
  const [hours, minutes] = time.split(':').map(Number);
  const result = parseISODate(date);
  result.setHours(hours, minutes, 0, 0);
  return result;
}

export function toTimeOfDay(date: Date): TimeOfDay {
  return format(date, 'HH:mm');
}

/** "08:00" → "8:00 AM" */
export function formatTimeOfDay(time: TimeOfDay): string {
  return format(atTime('2000-01-01', time), 'h:mm a');
}

export type DailySummary = {
  date: ISODate;
  /** Epoch milliseconds when the notification is shown. */
  fireAt: number;
  endingToday: number;
  /** Ending 1–3 days after `date`. */
  endingSoon: number;
};

/**
 * The summaries to schedule: today if the time is still ahead, then the following
 * days, 30 in all. Days with nothing to report are skipped. Counts come from the
 * dashboard's own rules, so a notification always matches what the app shows that day.
 */
export function planDailySummaries(items: readonly DashboardItem[], now: Date, time: TimeOfDay): DailySummary[] {
  const todayDate = today(now);
  const firstOffset = atTime(todayDate, time).getTime() > now.getTime() ? 0 : 1;
  const plan: DailySummary[] = [];
  for (let i = 0; i < SUMMARY_DAYS; i++) {
    const date = addDaysISO(todayDate, firstOffset + i);
    const {endingToday, endingSoon} = buildDashboard(items, date);
    if (endingToday + endingSoon > 0) plan.push({date, fireAt: atTime(date, time).getTime(), endingToday, endingSoon});
  }
  return plan;
}
