import {useEffect} from 'react';
import {AppState} from 'react-native';

import {forgetScheduled, syncDailySummaries} from '../../services/notifications/dailySummary';
import {useMembersStore} from '../../store/members.store';

/** Re-schedules the morning summaries on app open and after every add / renew / freeze. */
export function DailySummaryBootstrap() {
  useEffect(() => {
    const refresh = () => {
      forgetScheduled();
      void useMembersStore.getState().load();
    };
    const unsubscribe = useMembersStore.subscribe((state, previous) => {
      if (state.items !== previous.items) void syncDailySummaries();
    });
    const appState = AppState.addEventListener('change', state => {
      if (state === 'active') refresh();
    });
    refresh();
    return () => {
      unsubscribe();
      appState.remove();
    };
  }, []);
  return null;
}
