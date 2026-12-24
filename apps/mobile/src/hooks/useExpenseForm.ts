import {zodResolver} from '@hookform/resolvers/zod';
import {useState} from 'react';
import {useForm} from 'react-hook-form';

import {callGym} from '../api/gymApi';
import type {Expense, ExpenseCategory, ExpenseMode} from '@gym/domain/accounts';
import {today, type ISODate} from '@gym/domain/dates';
import {parseRupees} from '@gym/domain/money';
import {expenseSchema, type ExpenseValues} from '../validation/expense';

/** Add an expense, or edit / delete the given one. `onSaved` gets the date it belongs to. */
export function useExpenseForm(expense: Expense | null, onSaved: (date: ISODate) => void) {
  const [saveError, setSaveError] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);
  const form = useForm<ExpenseValues>({
    resolver: zodResolver(expenseSchema),
    defaultValues: expense
      ? {
          category: expense.category,
          title: expense.title,
          amount: String(expense.amount),
          mode: expense.mode,
          spentOn: expense.spentOn,
        }
      : {category: 'rent', title: '', amount: '', mode: 'cash', spentOn: today()},
    mode: 'onSubmit',
  });
  const [category, mode, spentOn] = form.watch(['category', 'mode', 'spentOn']);

  const submit = form.handleSubmit(async values => {
    setSaveError(null);
    const input = {...values, amount: parseRupees(values.amount) ?? 0};
    try {
      if (expense) await callGym('updateExpense', expense.id, input);
      else await callGym('insertExpense', input);
      onSaved(values.spentOn);
    } catch {
      setSaveError('accounts.expense.errors.saveFailed');
    }
  });

  const remove = async () => {
    if (!expense) return;
    setSaveError(null);
    setDeleting(true);
    try {
      await callGym('deleteExpense', expense.id);
      onSaved(expense.spentOn);
    } catch {
      setSaveError('accounts.expense.errors.deleteFailed');
      setDeleting(false);
    }
  };

  return {
    control: form.control,
    errors: form.formState.errors,
    busy: form.formState.isSubmitting || deleting,
    category,
    setCategory: (value: ExpenseCategory) => form.setValue('category', value),
    mode,
    setMode: (value: ExpenseMode) => form.setValue('mode', value),
    spentOn,
    setSpentOn: (value: ISODate) => form.setValue('spentOn', value),
    maxDate: today(),
    saveError,
    submit,
    remove,
  };
}
