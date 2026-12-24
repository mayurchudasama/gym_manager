import {
  buildFeeHistory,
  findApplicableRate,
  findUpcomingRate,
  perMonth,
  validateNewFee,
  type FeeRate,
} from '../fees';

let nextId = 1;
function rate(partial: Partial<FeeRate> & Pick<FeeRate, 'gender' | 'months' | 'amount' | 'effectiveFrom'>): FeeRate {
  return {id: nextId++, packageId: partial.months, packageName: null, reason: null, createdAt: '2026-01-01T00:00:00.000Z', ...partial};
}

describe('findApplicableRate (business rule 2)', () => {
  const rates = [
    rate({gender: 'M', months: 1, amount: 500, effectiveFrom: '2025-06-01'}),
    rate({gender: 'M', months: 1, amount: 600, effectiveFrom: '2026-01-01'}),
    rate({gender: 'M', months: 1, amount: 650, effectiveFrom: '2026-12-20'}),
    rate({gender: 'F', months: 1, amount: 700, effectiveFrom: '2026-01-01'}),
    rate({gender: 'M', months: 3, amount: 1500, effectiveFrom: '2026-01-01'}),
  ];

  it('picks the latest rate effective on or before the date', () => {
    expect(findApplicableRate(rates, 'M', 1, '2026-06-15')?.amount).toBe(600);
  });

  it('includes a rate that starts exactly on the date', () => {
    expect(findApplicableRate(rates, 'M', 1, '2026-01-01')?.amount).toBe(600);
    expect(findApplicableRate(rates, 'M', 1, '2026-12-20')?.amount).toBe(650);
  });

  it('ignores rates that start after the date', () => {
    expect(findApplicableRate(rates, 'M', 1, '2026-12-19')?.amount).toBe(600);
  });

  it('uses the older rate for a membership that started before a change', () => {
    expect(findApplicableRate(rates, 'M', 1, '2025-12-31')?.amount).toBe(500);
  });

  it('keeps genders and package lengths separate', () => {
    expect(findApplicableRate(rates, 'F', 1, '2026-06-15')?.amount).toBe(700);
    expect(findApplicableRate(rates, 'M', 3, '2026-06-15')?.amount).toBe(1500);
  });

  it('returns null before any rate exists', () => {
    expect(findApplicableRate(rates, 'M', 1, '2025-05-31')).toBeNull();
    expect(findApplicableRate(rates, 'F', 12, '2026-06-15')).toBeNull();
  });

  it('lets the later-inserted row win when two rows share an effective date', () => {
    const sameDay = [
      rate({id: 100, gender: 'M', months: 6, amount: 2800, effectiveFrom: '2026-03-01'}),
      rate({id: 101, gender: 'M', months: 6, amount: 2900, effectiveFrom: '2026-03-01'}),
    ];
    expect(findApplicableRate(sameDay, 'M', 6, '2026-03-01')?.amount).toBe(2900);
  });
});

describe('findUpcomingRate', () => {
  it('returns the nearest future change', () => {
    const rates = [
      rate({gender: 'M', months: 1, amount: 600, effectiveFrom: '2026-01-01'}),
      rate({gender: 'M', months: 1, amount: 700, effectiveFrom: '2027-03-01'}),
      rate({gender: 'M', months: 1, amount: 650, effectiveFrom: '2027-01-01'}),
    ];
    expect(findUpcomingRate(rates, 'M', 1, '2026-12-17')?.amount).toBe(650);
    expect(findUpcomingRate(rates, 'M', 1, '2027-03-01')).toBeNull();
  });
});

describe('perMonth', () => {
  it('rounds to whole rupees', () => {
    expect(perMonth(1500, 3)).toBe(500);
    expect(perMonth(2800, 6)).toBe(467);
    expect(perMonth(5200, 12)).toBe(433);
  });
});

describe('buildFeeHistory', () => {
  const rates = [
    rate({gender: 'M', months: 1, amount: 500, effectiveFrom: '2025-06-01'}),
    rate({gender: 'F', months: 1, amount: 600, effectiveFrom: '2025-06-01'}),
    rate({gender: 'M', months: 1, amount: 600, effectiveFrom: '2026-01-01', reason: 'New equipment'}),
    rate({gender: 'F', months: 1, amount: 700, effectiveFrom: '2026-01-01'}),
    rate({gender: 'M', months: 3, amount: 1500, effectiveFrom: '2026-01-01'}),
  ];

  it('lists only real changes, newest date first, with the replaced amount', () => {
    const groups = buildFeeHistory(rates);
    expect(groups).toHaveLength(1);
    expect(groups[0].effectiveFrom).toBe('2026-01-01');
    expect(groups[0].changes.map(c => [c.rate.gender, c.rate.months, c.previousAmount, c.rate.amount])).toEqual([
      ['M', 1, 500, 600],
      ['F', 1, 600, 700],
    ]);
  });

  it('filters by gender', () => {
    const groups = buildFeeHistory(rates, 'F');
    expect(groups[0].changes).toHaveLength(1);
    expect(groups[0].changes[0].rate.gender).toBe('F');
  });

  it('is empty when nothing has changed since the seed', () => {
    expect(buildFeeHistory(rates.slice(0, 2))).toEqual([]);
  });
});

describe('validateNewFee', () => {
  const base = {gender: 'M' as const, packageId: 1, amount: 650, effectiveFrom: '2026-12-18'};
  it('accepts a positive amount from today onwards', () => {
    expect(validateNewFee(base, '2026-12-17')).toBeNull();
    expect(validateNewFee({...base, effectiveFrom: '2026-12-17'}, '2026-12-17')).toBeNull();
  });
  it('rejects zero, fractions and huge amounts', () => {
    expect(validateNewFee({...base, amount: 0}, '2026-12-17')).toBe('amountInvalid');
    expect(validateNewFee({...base, amount: 99.5}, '2026-12-17')).toBe('amountInvalid');
    expect(validateNewFee({...base, amount: 2_000_000}, '2026-12-17')).toBe('amountTooLarge');
  });
  it('rejects a start date in the past', () => {
    expect(validateNewFee({...base, effectiveFrom: '2026-12-16'}, '2026-12-17')).toBe('effectiveFromPast');
  });
});
