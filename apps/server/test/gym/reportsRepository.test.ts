import {describe, it} from 'node:test';

import {createGymDatabase} from '../node-sqlite.ts';
import {seedDefaultFees} from '../../src/gym/repositories/feeRatesRepository.ts';
import {createMember} from '../../src/gym/repositories/membersRepository.ts';
import {collectPayment} from '../../src/gym/repositories/membershipsRepository.ts';
import {collectionByMonth} from '../../src/gym/repositories/reportsRepository.ts';
import {expect} from '../expect.ts';

async function setup() {
  const db = createGymDatabase();
  await seedDefaultFees(db, '2026-01-01');
  return db;
}

describe('collectionByMonth', () => {
  it('sums payments per month from the given date', async () => {
    const db = await setup();
    const base = {address: null, gender: 'M' as const, packageId: 2, mode: 'cash' as const};
    const a = await createMember(db, {...base, name: 'A', mobile: '9825000001', startDate: '2026-11-20', paidNow: 1000, today: '2026-11-20'});
    await createMember(db, {...base, name: 'B', mobile: '9825000002', startDate: '2026-12-02', paidNow: 1500, today: '2026-12-02'});
    await createMember(db, {...base, name: 'C', mobile: '9825000003', startDate: '2026-06-02', paidNow: 1500, today: '2026-06-02'});
    await collectPayment(db, {memberId: a, amount: 500, mode: 'upi', today: '2026-12-10'});

    const byMonth = await collectionByMonth(db, '2026-07-01');
    expect(Object.fromEntries(byMonth)).toEqual({'2026-11': 1000, '2026-12': 2000});
  });
});
