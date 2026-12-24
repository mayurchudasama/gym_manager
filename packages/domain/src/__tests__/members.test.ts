import type {FeeRate} from '../fees';
import {
  countByFilter,
  currentMembership,
  formatMobile,
  initials,
  matchesFilter,
  matchesSearch,
  membershipDue,
  membershipProgress,
  membershipStatus,
  normalizeMobile,
  rateForStart,
  sortSummaries,
  summarizeMember,
  totalDue,
  type Member,
  type Membership,
  type MemberSummary,
} from '../members';

const TODAY = '2026-12-14';

describe('membershipStatus', () => {
  it('is expiring from 3 days before through the end date', () => {
    expect(membershipStatus('2026-12-14', TODAY)).toBe('expiring');
    expect(membershipStatus('2026-12-17', TODAY)).toBe('expiring');
    expect(membershipStatus('2026-12-18', TODAY)).toBe('active');
  });
  it('is expired the day after the end date', () => {
    expect(membershipStatus('2026-12-13', TODAY)).toBe('expired');
  });
});

describe('dues (business rule 5)', () => {
  it('is fee minus payments, never negative', () => {
    expect(membershipDue({feeAmount: 1500, paid: 1000})).toBe(500);
    expect(membershipDue({feeAmount: 600, paid: 600})).toBe(0);
    expect(membershipDue({feeAmount: 600, paid: 700})).toBe(0);
  });
  it('adds up across memberships', () => {
    expect(totalDue([{feeAmount: 1500, paid: 1000}, {feeAmount: 600, paid: 0}, {feeAmount: 600, paid: 600}])).toBe(1100);
  });
});

function membership(partial: Partial<Membership> & Pick<Membership, 'id' | 'startDate' | 'endDate'>): Membership {
  return {
    memberId: 1,
    packageId: 1,
    packageName: null,
    months: 1,
    feeAmount: 600,
    status: 'active',
    paid: 600,
    freezeDays: 0,
    frozenFrom: null,
    frozenUntil: null,
    ...partial,
  };
}

describe('currentMembership', () => {
  const past = membership({id: 1, startDate: '2026-08-15', endDate: '2026-09-14'});
  const now = membership({id: 2, startDate: '2026-09-15', endDate: '2026-12-14'});
  const next = membership({id: 3, startDate: '2026-12-15', endDate: '2027-01-14'});

  it('prefers the membership that covers today over a renewal that starts later', () => {
    expect(currentMembership([past, now, next], TODAY)?.id).toBe(2);
  });
  it('falls back to the latest one when none covers today', () => {
    expect(currentMembership([past], TODAY)?.id).toBe(1);
    expect(currentMembership([past, next], TODAY)?.id).toBe(3);
  });
  it('returns null without memberships', () => {
    expect(currentMembership([], TODAY)).toBeNull();
  });
});

describe('membershipProgress', () => {
  it('is full on the last day and clamped', () => {
    expect(membershipProgress({startDate: '2026-09-15', endDate: '2026-12-14'}, TODAY)).toBe(1);
    expect(membershipProgress({startDate: '2026-12-15', endDate: '2027-01-14'}, TODAY)).toBe(0);
    expect(membershipProgress({startDate: '2026-12-01', endDate: '2026-12-30'}, TODAY)).toBeCloseTo(14 / 30);
  });
});

describe('summaries, filters and search', () => {
  const member: Member = {id: 1, name: 'Kiran Solanki', mobile: '9825012345', address: null, gender: 'M', joinedOn: '2026-05-15'};
  const summary = summarizeMember(
    member,
    [
      membership({id: 1, startDate: '2026-08-15', endDate: '2026-09-14'}),
      membership({id: 2, months: 3, feeAmount: 1500, paid: 1000, startDate: '2026-09-15', endDate: '2026-12-14'}),
    ],
    TODAY,
  ) as MemberSummary;

  it('summarises the current package and total due', () => {
    expect(summary).toMatchObject({months: 3, status: 'expiring', daysLeft: 0, due: 500});
  });

  it('filters by status and dues', () => {
    expect(matchesFilter(summary, 'all')).toBe(true);
    expect(matchesFilter(summary, 'expiring')).toBe(true);
    expect(matchesFilter(summary, 'active')).toBe(false);
    expect(matchesFilter(summary, 'dues')).toBe(true);
  });

  it('searches by name or mobile digits', () => {
    expect(matchesSearch(summary, 'kiran')).toBe(true);
    expect(matchesSearch(summary, 'SOLANKI')).toBe(true);
    expect(matchesSearch(summary, '98250 12')).toBe(true);
    expect(matchesSearch(summary, 'pooja')).toBe(false);
    expect(matchesSearch(summary, '  ')).toBe(true);
  });

  it('sorts most urgent first and expired last', () => {
    const make = (name: string, endDate: string, status: MemberSummary['status']): MemberSummary => ({
      ...summary,
      name,
      endDate,
      status,
    });
    const sorted = sortSummaries([
      make('Old', '2026-11-01', 'expired'),
      make('Later', '2027-08-02', 'active'),
      make('Recent', '2026-12-02', 'expired'),
      make('Today', '2026-12-14', 'expiring'),
    ]);
    expect(sorted.map(s => s.name)).toEqual(['Today', 'Later', 'Recent', 'Old']);
    expect(countByFilter(sorted)).toEqual({all: 4, active: 1, expiring: 1, expired: 2, dues: 4});
  });
});

describe('member text helpers', () => {
  it('builds initials', () => {
    expect(initials('Kiran Solanki')).toBe('KS');
    expect(initials('  hetal  ben  vaghela ')).toBe('HV');
    expect(initials('Jay')).toBe('J');
    expect(initials('')).toBe('?');
  });
  it('normalises Indian mobiles', () => {
    expect(normalizeMobile('98250 12345')).toBe('9825012345');
    expect(normalizeMobile('+91 98250-12345')).toBe('9825012345');
    expect(normalizeMobile('098250 12345')).toBe('9825012345');
    expect(normalizeMobile('12345 67890')).toBeNull();
    expect(normalizeMobile('98250 1234')).toBeNull();
    expect(formatMobile('9825012345')).toBe('98250 12345');
  });
});

describe('rateForStart (fee snapshot source)', () => {
  const rates: FeeRate[] = [
    {id: 1, packageId: 1, packageName: null, gender: 'M', months: 1, amount: 600, effectiveFrom: '2026-12-01', reason: null, createdAt: ''},
    {id: 2, packageId: 1, packageName: null, gender: 'M', months: 1, amount: 650, effectiveFrom: '2027-01-01', reason: null, createdAt: ''},
  ];
  it('uses the rate in effect on the start date', () => {
    expect(rateForStart(rates, 'M', 1, '2026-12-31')?.amount).toBe(600);
    expect(rateForStart(rates, 'M', 1, '2027-01-01')?.amount).toBe(650);
  });
  it('falls back to the earliest rate for start dates before the first rate (old ledger entries)', () => {
    expect(rateForStart(rates, 'M', 1, '2025-06-01')?.amount).toBe(600);
  });
});

describe('summarizeMember with a renewal made in advance', () => {
  const member = {id: 1, name: 'Kiran', mobile: '9825012345', address: null, gender: 'M' as const, joinedOn: '2026-09-15'};
  it('is not expiring while the next package is already booked', () => {
    const running = membership({id: 1, months: 3, startDate: '2026-09-15', endDate: '2026-12-14'});
    const booked = membership({id: 2, months: 1, startDate: '2026-12-15', endDate: '2027-01-14'});
    expect(summarizeMember(member, [running, booked], '2026-12-14')).toMatchObject({
      months: 3,
      endDate: '2027-01-14',
      status: 'active',
      daysLeft: 31,
    });
  });
});
