import {useFocusEffect} from '@react-navigation/native';
import {useCallback, useMemo, useState} from 'react';
import {Linking} from 'react-native';
import {useTranslation} from 'react-i18next';

import {callGym} from '../api/gymApi';
import {buildDashboard, collectionSeries, type MonthTotal} from '@gym/domain/dashboard';
import {formatDisplayDate, recentMonthStarts, today} from '@gym/domain/dates';
import type {MemberSummary} from '@gym/domain/members';
import {packageLabel} from '@gym/domain/packages';
import {whatsAppUrl} from '@gym/domain/whatsapp';
import {useMembersStore} from '../store/members.store';
import {useSessionStore} from '../store/session.store';

/** Months in the collection chart (Main mockup: last 6 months). */
export const CHART_MONTHS = 6;
/** Rows in the "Expiring soon" card before "See all". */
export const EXPIRING_PREVIEW = 3;

export function useDashboard() {
  const {t} = useTranslation();
  const {status: membersStatus, items, load: loadMembers} = useMembersStore();
  const [collection, setCollection] = useState<Map<string, number> | null>(null);
  // Set by the admin in the CMS; comes with the sign-in and is refreshed with the data.
  const gymName = useSessionStore(state => state.account?.gymName ?? null);
  const [extraFailed, setExtraFailed] = useState(false);
  const date = today();

  const load = useCallback(async () => {
    setExtraFailed(false);
    const membersLoad = loadMembers();
    try {
      const byMonth = await callGym('collectionByMonth', recentMonthStarts(today(), CHART_MONTHS)[0]);
      setCollection(new Map(byMonth));
    } catch {
      setExtraFailed(true);
    }
    await membersLoad;
  }, [loadMembers]);

  // Counts depend on today's date and on changes made in other tabs.
  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  const stats = useMemo(() => buildDashboard(items, date), [items, date]);
  const series: MonthTotal[] = useMemo(
    () => (collection ? collectionSeries(collection, date, CHART_MONTHS) : []),
    [collection, date],
  );

  /** docs/SPEC.md §4 reminder, in the app language, signed with the gym name. */
  const sendReminder = (member: MemberSummary) => {
    const lines = [
      t('reminder.message', {
        name: member.name,
        package: packageLabel(t, member),
        date: formatDisplayDate(member.endDate),
      }),
    ];
    if (gymName) lines.push(`— ${gymName}`);
    void Linking.openURL(whatsAppUrl(member.mobile, lines.join('\n'))).catch(() => undefined);
  };

  const failed = membersStatus === 'error' || extraFailed;
  return {
    status: failed ? 'error' : membersStatus === 'ready' && collection ? 'ready' : 'loading',
    retry: load,
    today: date,
    gymName,
    stats,
    expiringPreview: stats.expiring.slice(0, EXPIRING_PREVIEW),
    series,
    thisMonthCollection: series[series.length - 1]?.amount ?? 0,
    sendReminder,
  } as const;
}
