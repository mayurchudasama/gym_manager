import {z} from 'zod';

import {isValidFreezeDays} from '@gym/domain/freeze';
import {parseRupees} from '@gym/domain/money';

const mode = z.enum(['cash', 'upi']);

/** Renew screen. The received amount is checked against the total payable in the hook. */
export const renewSchema = z.object({
  /** Null until the owner picks another card than the preselected one. */
  packageId: z.number().int().nullable(),
  received: z
    .string()
    .trim()
    .refine(value => value === '' || parseRupees(value) !== null, 'payments.errors.amountInvalid'),
  mode,
  sendReceipt: z.boolean(),
});
export type RenewValues = z.infer<typeof renewSchema>;

/** Collect due sheet. The amount is checked against the total due in the hook. */
export const collectSchema = z.object({
  amount: z
    .string()
    .trim()
    .min(1, 'payments.errors.amountRequired')
    .refine(value => (parseRupees(value) ?? 0) > 0, 'payments.errors.amountInvalid'),
  mode,
  sendReceipt: z.boolean(),
});
export type CollectValues = z.infer<typeof collectSchema>;

/** Freeze sheet: whole days, 1–90. */
export const freezeSchema = z.object({
  days: z
    .string()
    .trim()
    .min(1, 'freeze.errors.daysRequired')
    .refine(value => /^\d+$/.test(value) && isValidFreezeDays(Number(value)), 'freeze.errors.daysInvalid'),
});
export type FreezeValues = z.infer<typeof freezeSchema>;
