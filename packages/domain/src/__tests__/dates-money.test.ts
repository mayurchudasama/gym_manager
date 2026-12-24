import {addDaysISO, formatDisplayDate, isISODate, membershipEndDate} from '../dates';
import {formatRupees, groupIndian, parseRupees} from '../money';

describe('membershipEndDate (business rule 3)', () => {
  it('adds calendar months and subtracts one day', () => {
    expect(membershipEndDate('2026-12-14', 1)).toBe('2027-01-13');
    expect(membershipEndDate('2026-09-15', 3)).toBe('2026-12-14');
    expect(membershipEndDate('2026-01-01', 12)).toBe('2026-12-31');
  });

  it('clamps month ends instead of using 30-day math', () => {
    expect(membershipEndDate('2026-01-31', 1)).toBe('2026-02-27');
    expect(membershipEndDate('2028-01-31', 1)).toBe('2028-02-28');
    expect(membershipEndDate('2026-03-01', 1)).toBe('2026-03-31');
  });
});

describe('date helpers', () => {
  it('adds days across month and year boundaries', () => {
    expect(addDaysISO('2026-12-31', 1)).toBe('2027-01-01');
  });
  it('formats like the mockups', () => {
    expect(formatDisplayDate('2026-12-15')).toBe('15 Dec 2026');
  });
  it('rejects impossible dates', () => {
    expect(isISODate('2026-02-30')).toBe(false);
    expect(isISODate('2026-02-28')).toBe(true);
  });
});

describe('money (business rule 6)', () => {
  it('uses Indian digit grouping', () => {
    expect(groupIndian(600)).toBe('600');
    expect(groupIndian(1500)).toBe('1,500');
    expect(groupIndian(150000)).toBe('1,50,000');
    expect(groupIndian(12345678)).toBe('1,23,45,678');
  });
  it('formats rupees', () => {
    expect(formatRupees(48600)).toBe('₹48,600');
    expect(formatRupees(-12000)).toBe('-₹12,000');
  });
  it('parses user input', () => {
    expect(parseRupees(' 1,500 ')).toBe(1500);
    expect(parseRupees('₹600')).toBe(600);
    expect(parseRupees('12.5')).toBeNull();
    expect(parseRupees('')).toBeNull();
  });
});
