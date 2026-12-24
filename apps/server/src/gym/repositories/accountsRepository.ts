import {
  EXPENSE_CATEGORIES,
  EXPENSE_MODES,
  type Expense,
  type ExpenseInput,
  type Income,
} from '@gym/domain/accounts';
import {addMonthsISO, firstOfMonth, isISODate, type ISODate} from '@gym/domain/dates';
import type {SqlExecutor, SqlRow, SqlValue} from '../types.ts';

const toExpense = (row: SqlRow): Expense => ({
  id: Number(row.id),
  category: EXPENSE_CATEGORIES.find(category => category === row.category) ?? 'other',
  title: String(row.title),
  amount: Number(row.amount),
  mode: EXPENSE_MODES.find(mode => mode === row.mode) ?? 'cash',
  spentOn: String(row.spent_on),
});

const toIncome = (row: SqlRow): Income => ({
  id: Number(row.id),
  memberId: Number(row.member_id),
  memberName: String(row.name),
  months: Number(row.months),
  packageName: row.package_name == null ? null : String(row.package_name),
  amount: Number(row.amount),
  mode: row.mode === 'upi' ? 'upi' : 'cash',
  paidOn: String(row.paid_on),
});

/** First day of the month and of the next one. */
function monthBounds(month: ISODate): [ISODate, ISODate] {
  const start = firstOfMonth(month);
  return [start, addMonthsISO(start, 1)];
}

/** Payments received in the month that `month` falls in, newest first. */
export async function listIncome(db: SqlExecutor, month: ISODate): Promise<Income[]> {
  const result = await db.execute(
    `SELECT p.id, p.member_id, p.amount, p.mode, p.paid_on, m.name, ms.months, ms.package_name
     FROM payments p
     JOIN members m ON m.gym_id = p.gym_id AND m.id = p.member_id
     JOIN memberships ms ON ms.gym_id = p.gym_id AND ms.id = p.membership_id
     WHERE p.gym_id = ? AND p.paid_on >= ? AND p.paid_on < ? ORDER BY p.paid_on DESC, p.id DESC`,
    [db.gymId, ...monthBounds(month)],
  );
  return result.rows.map(toIncome);
}

export async function listExpenses(db: SqlExecutor, month: ISODate): Promise<Expense[]> {
  const result = await db.execute(
    `SELECT id, category, title, amount, mode, spent_on FROM expenses
     WHERE gym_id = ? AND spent_on >= ? AND spent_on < ? ORDER BY spent_on DESC, id DESC`,
    [db.gymId, ...monthBounds(month)],
  );
  return result.rows.map(toExpense);
}

function expenseValues(input: ExpenseInput): SqlValue[] {
  if (!Number.isSafeInteger(input.amount) || input.amount <= 0) throw new RangeError('Expense must be a positive whole amount');
  if (!isISODate(input.spentOn)) throw new RangeError('Invalid expense date');
  return [input.category, input.title.trim(), input.amount, input.mode, input.spentOn];
}

export async function insertExpense(db: SqlExecutor, input: ExpenseInput): Promise<number> {
  const result = await db.execute(
    'INSERT INTO expenses (gym_id, category, title, amount, mode, spent_on) VALUES (?, ?, ?, ?, ?, ?)',
    [db.gymId, ...expenseValues(input)],
  );
  return Number(result.insertId);
}

export async function updateExpense(db: SqlExecutor, id: number, input: ExpenseInput): Promise<void> {
  await db.execute('UPDATE expenses SET category = ?, title = ?, amount = ?, mode = ?, spent_on = ? WHERE gym_id = ? AND id = ?', [
    ...expenseValues(input),
    db.gymId,
    id,
  ]);
}

export async function deleteExpense(db: SqlExecutor, id: number): Promise<void> {
  await db.execute('DELETE FROM expenses WHERE gym_id = ? AND id = ?', [db.gymId, id]);
}
