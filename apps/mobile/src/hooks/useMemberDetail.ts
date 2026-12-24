import {useFocusEffect} from '@react-navigation/native';
import {useCallback, useState} from 'react';
import {Linking} from 'react-native';

import {callGym} from '../api/gymApi';
import type {MemberDetail} from '@gym/domain/gymCalls';
import {today} from '@gym/domain/dates';
import {canFreeze} from '@gym/domain/freeze';
import {
  currentMembership,
  daysUntil,
  isFrozen,
  memberStatus,
  membershipDue,
  membershipProgress,
  totalDue,
} from '@gym/domain/members';
import {whatsAppUrl} from '@gym/domain/whatsapp';
import {useMembersStore} from '../store/members.store';

type LoadState = {status: 'loading' | 'error' | 'missing'} | {status: 'ready'; detail: MemberDetail};

export function useMemberDetail(memberId: number) {
  const [state, setState] = useState<LoadState>({status: 'loading'});
  const resumeMembership = useMembersStore(store => store.resume);

  const load = useCallback(async () => {
    try {
      const detail = await callGym('getMemberDetail', memberId);
      setState(detail ? {status: 'ready', detail} : {status: 'missing'});
    } catch {
      setState({status: 'error'});
    }
  }, [memberId]);

  // Reload when coming back from Renew.
  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  const date = today();
  const view =
    state.status === 'ready'
      ? (() => {
          const {member, memberships, payments} = state.detail;
          const current = currentMembership(memberships, date);
          return {
            member,
            payments,
            history: memberships.map(m => ({membership: m, due: membershipDue(m)})),
            current: current
              ? {
                  membership: current,
                  status: memberStatus(current, date),
                  daysLeft: daysUntil(current.endDate, date),
                  progress: membershipProgress(current, date),
                  due: membershipDue(current),
                  frozen: isFrozen(current, date),
                  canFreeze: canFreeze(current, date),
                }
              : null,
            totalDue: totalDue(memberships),
          };
        })()
      : null;

  const call = () => {
    if (view) void Linking.openURL(`tel:+91${view.member.mobile}`).catch(() => undefined);
  };
  const whatsApp = () => {
    if (view) void Linking.openURL(whatsAppUrl(view.member.mobile)).catch(() => undefined);
  };

  /** Ends the freeze today. Returns false if it could not be saved. */
  const resume = async (): Promise<boolean> => {
    try {
      await resumeMembership({memberId, today: today()});
      await load();
      return true;
    } catch {
      return false;
    }
  };

  return {status: state.status, retry: load, reload: load, today: date, view, call, whatsApp, resume};
}
