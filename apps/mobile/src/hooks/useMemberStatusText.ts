import {useTranslation} from 'react-i18next';

import {formatShortDate, type ISODate} from '@gym/domain/dates';
import type {MemberStatus} from '@gym/domain/members';

/** "Ends today" / "Ends tomorrow" / "Ends 2 Aug" / "Expired 2 Dec" / "Frozen till 9 Jan" pill text. */
export function useMemberStatusText() {
  const {t} = useTranslation();
  return (
    status: MemberStatus,
    endDate: ISODate,
    daysLeft: number,
    todayDate: ISODate,
    frozenUntil: ISODate | null = null,
  ): string => {
    if (status === 'frozen' && frozenUntil) {
      return t('members.status.frozenUntil', {date: formatShortDate(frozenUntil, todayDate)});
    }
    if (status === 'expired') return t('members.status.expiredOn', {date: formatShortDate(endDate, todayDate)});
    if (daysLeft === 0) return t('members.status.endsToday');
    if (daysLeft === 1) return t('members.status.endsTomorrow');
    return t('members.status.endsOn', {date: formatShortDate(endDate, todayDate)});
  };
}
