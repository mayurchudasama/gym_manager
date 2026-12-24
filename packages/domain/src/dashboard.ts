import {compareISODate, monthKey, recentMonthStarts, type ISODate} from './dates';
import {summarizeMember, totalDue, type Member, type Membership, type MemberSummary} from './members';

export type DashboardStats = {
  /** Members whose cover has not ended (active, expiring or frozen). */
  active: {total: number; male: number; female: number};
  /** Members whose first package started this month. */
  newJoins: number;
  /** Packages ending today, and in the next 1–3 days (not counting members already renewed in advance). */
  endingToday: number;
  endingSoon: number;
  pendingDues: number;
  /** Cover ended and no new package yet. */
  expiredNotRenewed: number;
  /** Members ending within 3 days, nearest end first. */
  expiring: MemberSummary[];
};

export type DashboardItem = {member: Member; memberships: Membership[]};

export function buildDashboard(items: readonly DashboardItem[], todayDate: ISODate): DashboardStats {
  const stats: DashboardStats = {
    active: {total: 0, male: 0, female: 0},
    newJoins: 0,
    endingToday: 0,
    endingSoon: 0,
    pendingDues: 0,
    expiredNotRenewed: 0,
    expiring: [],
  };
  const thisMonth = monthKey(todayDate);
  for (const {member, memberships} of items) {
    stats.pendingDues += totalDue(memberships);
    if (monthKey(member.joinedOn) === thisMonth) stats.newJoins += 1;
    const summary = summarizeMember(member, memberships, todayDate);
    if (!summary) continue;
    if (summary.status === 'expired') {
      stats.expiredNotRenewed += 1;
      continue;
    }
    stats.active.total += 1;
    if (member.gender === 'M') stats.active.male += 1;
    else stats.active.female += 1;
    if (summary.status === 'expiring') {
      if (summary.daysLeft === 0) stats.endingToday += 1;
      else stats.endingSoon += 1;
      stats.expiring.push(summary);
    }
  }
  stats.expiring.sort((a, b) => compareISODate(a.endDate, b.endDate) || a.name.localeCompare(b.name));
  return stats;
}

export type MonthTotal = {monthStart: ISODate; amount: number};

/** Collection for each of the last `count` months (oldest first); months with no payments are 0. */
export function collectionSeries(byMonth: ReadonlyMap<string, number>, todayDate: ISODate, count = 6): MonthTotal[] {
  return recentMonthStarts(todayDate, count).map(monthStart => ({
    monthStart,
    amount: byMonth.get(monthKey(monthStart)) ?? 0,
  }));
}
