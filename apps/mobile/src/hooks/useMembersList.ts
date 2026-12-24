import {useFocusEffect} from '@react-navigation/native';
import {useCallback, useEffect, useMemo, useState} from 'react';

import {today} from '@gym/domain/dates';
import {
  countByFilter,
  matchesFilter,
  matchesSearch,
  sortSummaries,
  summarizeMember,
  type MemberFilter,
  type MemberSummary,
} from '@gym/domain/members';
import {useMembersStore} from '../store/members.store';

export const MEMBER_FILTERS: readonly MemberFilter[] = ['all', 'active', 'expiring', 'expired', 'dues'];

/**
 * @param requestedFilter a chip asked for by another screen (e.g. dashboard "See all");
 * @param onRequestApplied called once it is applied, so the request can be cleared.
 */
export function useMembersList(requestedFilter?: MemberFilter, onRequestApplied?: () => void) {
  const {status, items, load} = useMembersStore();
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<MemberFilter>('all');

  useEffect(() => {
    if (!requestedFilter) return;
    setFilter(requestedFilter);
    setQuery('');
    onRequestApplied?.();
  }, [requestedFilter, onRequestApplied]);

  // Statuses depend on today's date, so refresh whenever the tab is shown.
  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  const date = today();
  const summaries = useMemo(
    () =>
      sortSummaries(
        items
          .map(item => summarizeMember(item.member, item.memberships, date))
          .filter((summary): summary is MemberSummary => summary !== null),
      ),
    [items, date],
  );

  const counts = useMemo(() => countByFilter(summaries), [summaries]);
  const visible = useMemo(
    () => summaries.filter(s => matchesFilter(s, filter) && matchesSearch(s, query)),
    [summaries, filter, query],
  );

  return {
    status,
    retry: load,
    today: date,
    query,
    setQuery,
    filter,
    setFilter,
    counts,
    members: visible,
    hasAnyMembers: summaries.length > 0,
  };
}
