import type {ISODate} from './dates';
import type {PaymentMode} from './members';

export type ExpenseMode = PaymentMode | 'bank';
export const EXPENSE_MODES: readonly ExpenseMode[] = ['cash', 'upi', 'bank'];

export type ExpenseCategory = 'rent' | 'electricity' | 'equipment' | 'cleaning' | 'salary' | 'other';
export const EXPENSE_CATEGORIES: readonly ExpenseCategory[] = ['rent', 'electricity', 'equipment', 'cleaning', 'salary', 'other'];

/** Two-letter row badges from the Accounts mockup. */
export const CATEGORY_BADGES: Record<ExpenseCategory, string> = {
  rent: 'RT',
  electricity: 'EL',
  equipment: 'EQ',
  cleaning: 'CL',
  salary: 'SL',
  other: 'OT',
};

export type Expense = {
  id: number;
  category: ExpenseCategory;
  /** What it was for; empty means "show the category name". */
  title: string;
  amount: number;
  mode: ExpenseMode;
  spentOn: ISODate;
};
export type ExpenseInput = Omit<Expense, 'id'>;

export type Income = {
  id: number;
  memberId: number;
  memberName: string;
  months: number;
  packageName: string | null;
  amount: number;
  mode: PaymentMode;
  paidOn: ISODate;
};

export type MonthSummary = {collection: number; cash: number; upi: number; expenses: number; profit: number};

/** Net profit = money received in the month − money spent in the month (dues are not income until paid). */
export function summarizeMonth(
  income: readonly Pick<Income, 'amount' | 'mode'>[],
  expenses: readonly Pick<Expense, 'amount'>[],
): MonthSummary {
  const sum = (list: readonly {amount: number}[]) => list.reduce((total, row) => total + row.amount, 0);
  const cash = sum(income.filter(row => row.mode === 'cash'));
  const collection = sum(income);
  const spent = sum(expenses);
  return {collection, cash, upi: collection - cash, expenses: spent, profit: collection - spent};
}
