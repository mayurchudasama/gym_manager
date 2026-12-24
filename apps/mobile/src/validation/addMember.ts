import {z} from 'zod';

import {isISODate} from '@gym/domain/dates';
import {normalizeMobile} from '@gym/domain/members';
import {parseRupees} from '@gym/domain/money';

/** Add member form. Messages are translation keys; the paid amount is checked against the fee in the hook. */
export const addMemberSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, 'members.add.errors.nameRequired')
    .max(60, 'members.add.errors.nameTooLong'),
  mobile: z
    .string()
    .trim()
    .min(1, 'members.add.errors.mobileRequired')
    .refine(value => normalizeMobile(value) !== null, 'members.add.errors.mobileInvalid'),
  address: z.string().max(200, 'members.add.errors.addressTooLong'),
  gender: z.enum(['M', 'F']),
  /** Null until the owner picks another card than the preselected one. */
  packageId: z.number().int().nullable(),
  startDate: z.string().refine(isISODate, 'members.add.errors.dateInvalid'),
  paidNow: z
    .string()
    .trim()
    .refine(value => value === '' || parseRupees(value) !== null, 'members.add.errors.paidInvalid'),
  mode: z.enum(['cash', 'upi']),
});

/** Edit member sheet: the same rules, without the package and payment. */
export const editMemberSchema = addMemberSchema.pick({name: true, mobile: true, address: true, gender: true});
export type EditMemberValues = z.infer<typeof editMemberSchema>;

export type AddMemberValues = z.infer<typeof addMemberSchema>;
