import {useEffect, useMemo, useState} from 'react';

import {buildFeeHistory, type Gender} from '@gym/domain/fees';
import {useFeesStore} from '../store/fees.store';

export type FeeHistoryFilter = Gender | 'all';

export function useFeeHistory() {
  const {status, rates, load} = useFeesStore();
  const [filter, setFilter] = useState<FeeHistoryFilter>('all');

  useEffect(() => {
    if (status === 'idle') void load();
  }, [status, load]);

  const groups = useMemo(() => buildFeeHistory(rates, filter), [rates, filter]);

  return {status, retry: load, filter, setFilter, groups};
}
