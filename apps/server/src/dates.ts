/** Dates are 'YYYY-MM-DD' strings in the server's local time, like the app. */
export type ISODate = string;

const pad = (value: number) => String(value).padStart(2, '0');

export const today = (now = new Date()): ISODate => `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;

export const isISODate = (value: unknown): value is ISODate =>
  typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(`${value}T00:00:00Z`));

const dayNumber = (date: ISODate) => Date.parse(`${date}T00:00:00Z`) / 86_400_000;

export const daysBetween = (from: ISODate, to: ISODate) => Math.round(dayNumber(to) - dayNumber(from));

/** 'YYYY-MM' of a date. */
export const monthOf = (date: ISODate) => date.slice(0, 7);

export const isMonth = (value: unknown): value is string => typeof value === 'string' && /^\d{4}-(0[1-9]|1[0-2])$/.test(value);
