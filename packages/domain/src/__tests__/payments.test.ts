import {allocatePayment, InvalidPaymentError, renewalStartDate} from '../payments';

const items = [
  {id: 3, startDate: '2026-12-15', feeAmount: 1500, paid: 0},
  {id: 1, startDate: '2026-08-15', feeAmount: 600, paid: 600},
  {id: 2, startDate: '2026-09-15', feeAmount: 1500, paid: 1000},
];

describe('allocatePayment (oldest due first)', () => {
  it('clears the older due before the newer package', () => {
    expect(allocatePayment(items, 2000)).toEqual([
      {membershipId: 2, amount: 500},
      {membershipId: 3, amount: 1500},
    ]);
  });
  it('allows a partial payment', () => {
    expect(allocatePayment(items, 700)).toEqual([
      {membershipId: 2, amount: 500},
      {membershipId: 3, amount: 200},
    ]);
  });
  it('orders packages with the same start date by id', () => {
    const same = [
      {id: 9, startDate: '2026-12-01', feeAmount: 100, paid: 0},
      {id: 4, startDate: '2026-12-01', feeAmount: 100, paid: 0},
    ];
    expect(allocatePayment(same, 150)).toEqual([
      {membershipId: 4, amount: 100},
      {membershipId: 9, amount: 50},
    ]);
  });
  it('refuses more than the total due, zero, negatives and fractions', () => {
    expect(() => allocatePayment(items, 2001)).toThrow(InvalidPaymentError);
    expect(() => allocatePayment(items, 0)).toThrow(InvalidPaymentError);
    expect(() => allocatePayment(items, -5)).toThrow(InvalidPaymentError);
    expect(() => allocatePayment(items, 10.5)).toThrow(InvalidPaymentError);
  });
});

describe('renewalStartDate (business rule 4)', () => {
  it('starts the day after the current package ends', () => {
    expect(renewalStartDate([{endDate: '2026-12-14'}], '2026-12-10')).toBe('2026-12-15');
  });
  it('starts the next day when the package ends today', () => {
    expect(renewalStartDate([{endDate: '2026-12-18'}], '2026-12-18')).toBe('2026-12-19');
  });
  it('starts today when the package ended yesterday or earlier', () => {
    expect(renewalStartDate([{endDate: '2026-12-17'}], '2026-12-18')).toBe('2026-12-18');
    expect(renewalStartDate([{endDate: '2026-10-01'}], '2026-12-18')).toBe('2026-12-18');
  });
  it('chains after a renewal already made in advance', () => {
    expect(renewalStartDate([{endDate: '2026-12-14'}, {endDate: '2027-03-14'}], '2026-12-10')).toBe('2027-03-15');
  });
  it('starts today when there is no package', () => {
    expect(renewalStartDate([], '2026-12-18')).toBe('2026-12-18');
  });
});
