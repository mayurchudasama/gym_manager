import type {DashboardItem} from '../dashboard';
import {atTime, formatTimeOfDay, isTimeOfDay, planDailySummaries, SUMMARY_DAYS} from '../reminders';

let id = 1;
function item(periods: [string, string][], frozen: [string, string] | null = null): DashboardItem {
  const memberId = id++;
  return {
    member: {id: memberId, name: `M${memberId}`, mobile: '9825012345', address: null, gender: 'M', joinedOn: periods[0][0]},
    memberships: periods.map(([startDate, endDate]) => ({
      id: id++,
      memberId,
      packageId: 1, packageName: null, months: 1,
      feeAmount: 600,
      paid: 600,
      startDate,
      endDate,
      status: 'active',
      freezeDays: 0,
      frozenFrom: frozen?.[0] ?? null,
      frozenUntil: frozen?.[1] ?? null,
    })),
  };
}
const brief = (items: DashboardItem[], now: Date, time = '08:00') =>
  planDailySummaries(items, now, time).map(s => [s.date, s.endingToday, s.endingSoon]);

describe('planDailySummaries', () => {
  const early = atTime('2026-12-18', '07:00');

  it('reports from 3 days before the end through the end date and skips empty days', () => {
    expect(brief([item([['2026-11-26', '2026-12-25']])], early)).toEqual([
      ['2026-12-22', 0, 1],
      ['2026-12-23', 0, 1],
      ['2026-12-24', 0, 1],
      ['2026-12-25', 1, 0],
    ]);
  });

  it('includes today only while the time is still ahead', () => {
    const items = [item([['2026-11-19', '2026-12-18']])];
    expect(brief(items, early)).toEqual([['2026-12-18', 1, 0]]);
    expect(brief(items, atTime('2026-12-18', '08:00'))).toEqual([]);
    expect(brief(items, atTime('2026-12-18', '08:00'), '18:30')).toEqual([['2026-12-18', 1, 0]]);
  });

  it('fires at the chosen local time, across the year end', () => {
    const plan = planDailySummaries([item([['2026-12-03', '2027-01-02']])], early, '06:45');
    const last = plan[plan.length - 1];
    expect(last.date).toBe('2027-01-02');
    expect(new Date(last.fireAt)).toEqual(new Date(2027, 0, 2, 6, 45));
  });

  it('leaves out members renewed in advance or frozen that day', () => {
    expect(brief([item([['2026-11-21', '2026-12-20'], ['2026-12-21', '2027-03-20']])], early)).toEqual([]);
    expect(brief([item([['2026-11-21', '2026-12-25']], ['2026-12-18', '2026-12-24'])], early)).toEqual([['2026-12-25', 1, 0]]);
  });

  it('never plans more than 30 notifications, however many members there are', () => {
    const items = Array.from({length: 200}, (_, i) => {
      const end = new Date(2026, 11, 18 + (i % 60));
      const iso = `${end.getFullYear()}-${String(end.getMonth() + 1).padStart(2, '0')}-${String(end.getDate()).padStart(2, '0')}`;
      return item([['2026-11-01', iso]]);
    });
    expect(planDailySummaries(items, early, '08:00')).toHaveLength(SUMMARY_DAYS);
  });
});

describe('time of day', () => {
  it('validates and formats', () => {
    expect(['00:00', '23:59'].every(isTimeOfDay)).toBe(true);
    expect(['24:00', '8:00', '08:60', ''].some(isTimeOfDay)).toBe(false);
    expect(formatTimeOfDay('08:00')).toBe('8:00 AM');
    expect(formatTimeOfDay('18:30')).toBe('6:30 PM');
  });
});
