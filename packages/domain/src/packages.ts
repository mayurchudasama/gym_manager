import type {Gender} from './fees';

/** A package the owner sells. Members keep their own copy of its name and length. */
export type GymPackage = {
  id: number;
  /** Optional, e.g. "Cardio"; without it the package is called by its length ("3 months"). */
  name: string | null;
  months: number;
  /** False once deleted: no longer sold, but old fees and members still refer to it. */
  isActive: boolean;
};

export const MAX_PACKAGE_MONTHS = 36;
export const MAX_PACKAGE_NAME = 30;

export function isPackageMonths(value: number): boolean {
  return Number.isInteger(value) && value >= 1 && value <= MAX_PACKAGE_MONTHS;
}

export type NewPackageInput = {name: string | null; months: number; fees: Record<Gender, number>};
export type PackageUpdate = {id: number; name: string | null; months: number};

type Translate = (key: string, values?: Record<string, string | number>) => string;

/** "3 months", or "Cardio (3 months)" when the package has a name. */
export function packageLabel(t: Translate, item: {months: number; packageName: string | null}): string {
  const duration = t('fees.package', {count: item.months});
  return item.packageName ? t('packages.named', {name: item.packageName, duration}) : duration;
}

/** The same, short enough for a member row. */
export function packageShortLabel(t: Translate, item: {months: number; packageName: string | null}): string {
  const duration = t('members.monthsShort', {count: item.months});
  return item.packageName ? t('packages.named', {name: item.packageName, duration}) : duration;
}
