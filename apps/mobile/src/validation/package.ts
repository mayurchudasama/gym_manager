import {z} from 'zod';

import {isPackageMonths, MAX_PACKAGE_NAME} from '@gym/domain/packages';
import {feeAmount} from './feeEdit';

/** Edit package sheet. Messages are translation keys. */
export const editPackageSchema = z.object({
  name: z.string().trim().max(MAX_PACKAGE_NAME, 'packages.errors.nameTooLong'),
  months: z
    .string()
    .trim()
    .min(1, 'packages.errors.monthsRequired')
    .refine(value => /^\d+$/.test(value) && isPackageMonths(Number(value)), 'packages.errors.monthsInvalid'),
});

/** Add package sheet: the same, plus the first fee for each gender. */
export const addPackageSchema = editPackageSchema.extend({maleFee: feeAmount, femaleFee: feeAmount});
export type PackageValues = z.infer<typeof addPackageSchema>;
