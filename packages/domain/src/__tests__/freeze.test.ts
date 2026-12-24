import {canFreeze, isValidFreezeDays, planFreeze, planResume, shiftPeriod} from '../freeze';
import {countByFilter, isFrozen, memberStatus, summarizeMember, type Member, type Membership} from '../members';

const running = {
  startDate: '2026-12-01',
  endDate: '2026-12-31',
  freezeDays: 0,
  frozenFrom: null,
  frozenUntil: null,
};

describe('freeze', () => {
  it('moves the end date out by the frozen days and records the window', () => {
    expect(planFreeze(running, 10, '2026-12-18')).toEqual({
      endDate: '2027-01-10',
      freezeDays: 10,
      frozenFrom: '2026-12-18',
      frozenUntil: '2026-12-27',
      shiftDays: 10,
    });
  });

  it('only freezes a package that is running today and not already paused', () => {
    expect(canFreeze(running, '2026-12-18')).toBe(true);
    expect(canFreeze(running, '2026-12-31')).toBe(true);
    expect(canFreeze(running, '2027-01-01')).toBe(false); // ended
    expect(canFreeze(running, '2026-11-30')).toBe(false); // not started
    const paused = {...running, ...planFreeze(running, 5, '2026-12-18')};
    expect(canFreeze(paused, '2026-12-20')).toBe(false);
    expect(canFreeze(paused, '2026-12-23')).toBe(true); // freeze is over, may pause again
    expect(() => planFreeze(paused, 5, '2026-12-20')).toThrow(RangeError);
  });

  it('accepts 1–90 whole days', () => {
    expect(isValidFreezeDays(1)).toBe(true);
    expect(isValidFreezeDays(90)).toBe(true);
    expect(isValidFreezeDays(0)).toBe(false);
    expect(isValidFreezeDays(91)).toBe(false);
    expect(isValidFreezeDays(2.5)).toBe(false);
    expect(() => planFreeze(running, 0, '2026-12-18')).toThrow(RangeError);
  });

  it('resuming early gives back only the unused days', () => {
    const paused = {...running, ...planFreeze(running, 10, '2026-12-18')}; // frozen 18–27, ends 10 Jan
    expect(planResume(paused, '2026-12-22')).toEqual({
      endDate: '2027-01-04', // 6 unused days (22–27) come off
      freezeDays: 4,
      frozenFrom: '2026-12-18',
      frozenUntil: '2026-12-21',
      shiftDays: -6,
    });
  });

  it('resuming on the first frozen day cancels the freeze', () => {
    const paused = {...running, ...planFreeze(running, 10, '2026-12-18')};
    expect(planResume(paused, '2026-12-18')).toEqual({
      endDate: '2026-12-31',
      freezeDays: 0,
      frozenFrom: null,
      frozenUntil: null,
      shiftDays: -10,
    });
  });

  it('cannot resume a package that is not paused', () => {
    expect(() => planResume(running, '2026-12-18')).toThrow(RangeError);
  });

  it('moves a later package by the same days', () => {
    expect(shiftPeriod({startDate: '2027-01-01', endDate: '2027-03-31'}, 10)).toEqual({
      startDate: '2027-01-11',
      endDate: '2027-04-10',
    });
  });
});

describe('frozen status', () => {
  const member: Member = {id: 1, name: 'Kiran', mobile: '9825012345', address: null, gender: 'M', joinedOn: '2026-12-01'};
  const membership: Membership = {
    id: 1,
    memberId: 1,
    packageId: 1, packageName: null, months: 1,
    feeAmount: 600,
    status: 'active',
    paid: 600,
    ...running,
    ...planFreeze(running, 3, '2026-12-18'),
  };

  it('is frozen only inside the window', () => {
    expect(isFrozen(membership, '2026-12-17')).toBe(false);
    expect(isFrozen(membership, '2026-12-18')).toBe(true);
    expect(isFrozen(membership, '2026-12-20')).toBe(true);
    expect(isFrozen(membership, '2026-12-21')).toBe(false);
    expect(memberStatus(membership, '2026-12-19')).toBe('frozen');
    expect(memberStatus(membership, '2026-12-21')).toBe('active');
  });

  it('counts a frozen member under Active and shows until when', () => {
    const summary = summarizeMember(member, [membership], '2026-12-19');
    expect(summary).toMatchObject({status: 'frozen', frozenUntil: '2026-12-20', endDate: '2027-01-03'});
    expect(countByFilter(summary ? [summary] : [])).toMatchObject({all: 1, active: 1, expiring: 0, expired: 0});
  });
});
