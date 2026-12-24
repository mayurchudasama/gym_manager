import {useFocusEffect} from '@react-navigation/native';
import {useCallback, useMemo, useRef, useState} from 'react';

import {callGym} from '../api/gymApi';
import {summarizeMonth, type Expense, type Income} from '@gym/domain/accounts';
import {addMonthsISO, firstOfMonth, today, type ISODate} from '@gym/domain/dates';
import {totalDue} from '@gym/domain/members';
import {useMembersStore} from '../store/members.store';

type Loaded = {month: ISODate; income: Income[]; expenses: Expense[]};

/** Accounts tab: one month's income, expenses and profit. */
export function useAccounts() {
  const currentMonth = firstOfMonth(today());
  const [month, setMonth] = useState<ISODate>(currentMonth);
  const [data, setData] = useState<Loaded | null>(null);
  const [failed, setFailed] = useState(false);
  const request = useRef(0);
  const members = useMembersStore(state => state.items);

  const load = useCallback(async () => {
    // Only the newest request may update the screen when months are changed quickly.
    const id = ++request.current;
    setFailed(false);
    try {
      const [income, expenses] = await Promise.all([callGym('listIncome', month), callGym('listExpenses', month)]);
      if (id === request.current) setData({month, income, expenses});
    } catch {
      if (id === request.current) setFailed(true);
    }
  }, [month]);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  // Never show one month's figures under another month's name.
  const shown = data?.month === month ? data : null;
  const summary = useMemo(() => (shown ? summarizeMonth(shown.income, shown.expenses) : null), [shown]);
  const pendingDues = useMemo(() => members.reduce((sum, item) => sum + totalDue(item.memberships), 0), [members]);

  /** After a save: show the month the expense belongs to. */
  const showMonthOf = (date: ISODate) => {
    const target = firstOfMonth(date);
    if (target === month) void load();
    else setMonth(target);
  };

  return {
    month,
    isCurrentMonth: month === currentMonth,
    previousMonth: () => setMonth(addMonthsISO(month, -1)),
    nextMonth: () => {
      if (month < currentMonth) setMonth(addMonthsISO(month, 1));
    },
    failed,
    retry: load,
    income: shown?.income ?? [],
    expenses: shown?.expenses ?? [],
    summary,
    pendingDues,
    showMonthOf,
  };
}
