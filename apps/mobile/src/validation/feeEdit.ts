import {z} from 'zod';

import {isISODate} from '@gym/domain/dates';
import {MAX_FEE_AMOUNT} from '@gym/domain/fees';
import {parseRupees} from '@gym/domain/money';

/** A package fee typed by the owner: whole rupees, above zero. */
export const feeAmount = z
  .string()
  .trim()
  .min(1, 'fees.edit.errors.amountRequired')
  .refine(value => (parseRupees(value) ?? 0) > 0, 'fees.edit.errors.amountInvalid')
  .refine(value => (parseRupees(value) ?? 0) <= MAX_FEE_AMOUNT, 'fees.edit.errors.amountTooLarge');

/** Form values for the Edit fee sheet. Messages are translation keys. */
export const feeEditSchema = z.object({
  amount: feeAmount,
  effectiveFrom: z.string().refine(isISODate, 'fees.edit.errors.dateInvalid'),
  reason: z.string().max(120, 'fees.edit.errors.reasonTooLong'),
});

export type FeeEditValues = z.infer<typeof feeEditSchema>;
