import {buildDashboard, collectionSeries} from '../dashboard';
import {recentMonthStarts} from '../dates';
import type {Member, Membership} from '../members';
import {formatCompactRupees} from '../money';

const TODAY = '2026-12-14';

let nextId = 1;
function member(name: string, gender: 'M' | 'F', joinedOn: string): Member {
  return {id: nextId++, name, mobile: `98250${String(nextId).padStart(5, '0')}`, address: null, gender, joinedOn};
}
function pkg(startDate: string, endDate: string, feeAmount = 600, paid = 600): Membership {
  return {
    id: nextId++,
    memberId: 0,
    packageId: 1, packageName: null, months: 1,
    feeAmount,
    startDate,
    endDate,
    status: 'active',
    paid,
    freezeDays: 0,
    frozenFrom: null,
    frozenUntil: null,
  };
}

describe('buildDashboard', () => {
  const items = [
    // Ends today, ₹500 due, joined last month.
    {member: member('Kiran Solanki', 'M', '2026-11-15'), memberships: [pkg('2026-11-15', '2026-12-14', 1500, 1000)]},
    // Ends in 2 days, joined this month.
    {member: member('Jay Parmar', 'M', '2026-12-01'), memberships: [pkg('2026-11-17', '2026-12-16')]},
    // Ends today but already renewed in advance: not counted as ending.
    {member: member('Pooja Joshi', 'F', '2026-10-15'), memberships: [pkg('2026-11-15', '2026-12-14'), pkg('2026-12-15', '2027-01-14', 700, 0)]},
    // Active, far from ending.
    {member: member('Riya Shah', 'F', '2026-12-10'), memberships: [pkg('2026-12-10', '2027-01-09')]},
    // Expired, with an old due.
    {member: member('Amit Patel', 'M', '2026-09-01'), memberships: [pkg('2026-09-01', '2026-09-30', 600, 400)]},
  ];
  const stats = buildDashboard(items, TODAY);

  it('counts active members by gender, excluding expired', () => {
    expect(stats.active).toEqual({total: 4, male: 2, female: 2});
    expect(stats.expiredNotRenewed).toBe(1);
  });

  it('counts packages ending today and in the next 3 days, skipping advance renewals', () => {
    expect(stats.endingToday).toBe(1);
    expect(stats.endingSoon).toBe(1);
    expect(stats.expiring.map(s => s.name)).toEqual(['Kiran Solanki', 'Jay Parmar']);
  });

  it('adds up dues across every member, including expired and advance packages', () => {
    expect(stats.pendingDues).toBe(500 + 700 + 200);
  });

  it('counts members who joined this month', () => {
    expect(stats.newJoins).toBe(2);
  });

  it('is all zero with no members', () => {
    expect(buildDashboard([], TODAY)).toMatchObject({active: {total: 0, male: 0, female: 0}, pendingDues: 0, expiring: []});
  });
});

describe('collection chart', () => {
  it('lists the last 6 months oldest first, crossing the year', () => {
    expect(recentMonthStarts('2027-02-10', 6)).toEqual([
      '2026-09-01',
      '2026-10-01',
      '2026-11-01',
      '2026-12-01',
      '2027-01-01',
      '2027-02-01',
    ]);
  });

  it('fills months without payments with 0', () => {
    const byMonth = new Map([
      ['2026-12', 48600],
      ['2026-08', 42000],
      ['2026-05', 99999], // outside the window
    ]);
    expect(collectionSeries(byMonth, TODAY).map(p => p.amount)).toEqual([0, 42000, 0, 0, 0, 48600]);
  });

  it('formats short amounts like the mockup', () => {
    expect(formatCompactRupees(0)).toBe('0');
    expect(formatCompactRupees(800)).toBe('800');
    expect(formatCompactRupees(38000)).toBe('38k');
    expect(formatCompactRupees(48600)).toBe('48.6k');
    expect(formatCompactRupees(99990)).toBe('1L');
    expect(formatCompactRupees(125000)).toBe('1.3L');
  });
});
