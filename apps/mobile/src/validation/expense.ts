import {z} from 'zod';

import {isISODate, today} from '@gym/domain/dates';
import {parseRupees} from '@gym/domain/money';

/** Add / edit expense sheet. Messages are translation keys. */
export const expenseSchema = z.object({
  category: z.enum(['rent', 'electricity', 'equipment', 'cleaning', 'salary', 'other']),
  title: z.string().trim().max(60, 'accounts.expense.errors.titleTooLong'),
  amount: z
    .string()
    .trim()
    .min(1, 'accounts.expense.errors.amountRequired')
    .refine(value => (parseRupees(value) ?? 0) > 0, 'accounts.expense.errors.amountInvalid'),
  mode: z.enum(['cash', 'upi', 'bank']),
  spentOn: z.string().refine(value => isISODate(value) && value <= today(), 'accounts.expense.errors.dateInvalid'),
});
export type ExpenseValues = z.infer<typeof expenseSchema>;
