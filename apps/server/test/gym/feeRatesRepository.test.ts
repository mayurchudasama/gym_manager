import {describe, it} from 'node:test';

import {createGymDatabase} from '../node-sqlite.ts';
import {findApplicableRate} from '@gym/domain/fees';
import {insertFeeRate, listFeeRates, seedDefaultFees} from '../../src/gym/repositories/feeRatesRepository.ts';
import {expect} from '../expect.ts';

async function freshDatabase() {
  const db = createGymDatabase();
  return db;
}

describe('schema', () => {
  it('creates every gym table, each with a gym_id', async () => {
    const db = await freshDatabase();
    const tables = await db.execute("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' AND name <> 'gyms' ORDER BY name");
    expect(tables.rows.map(row => row.name)).toEqual(['expenses', 'fee_rates', 'members', 'memberships', 'packages', 'payments', 'settings']);
    for (const {name} of tables.rows) {
      const columns = (await db.execute(`PRAGMA table_info(${String(name)})`)).rows.map(row => row.name);
      expect(columns).toContain('gym_id');
    }
  });
});

describe('fee rates repository', () => {
  it('seeds the default fee table once', async () => {
    const db = await freshDatabase();
    expect(await seedDefaultFees(db, '2026-12-17')).toBe(true);
    expect(await seedDefaultFees(db, '2026-12-18')).toBe(false);
    const rates = await listFeeRates(db);
    expect(rates).toHaveLength(8);
    expect(findApplicableRate(rates, 'M', 1, '2026-12-17')?.amount).toBe(600);
    expect(findApplicableRate(rates, 'F', 4, '2026-12-17')?.amount).toBe(5600);
    expect(rates.every(r => r.effectiveFrom === '2026-12-17')).toBe(true);
  });

  it('inserts a new row for a change and keeps the old one (never UPDATE)', async () => {
    const db = await freshDatabase();
    await seedDefaultFees(db, '2026-12-17');
    await insertFeeRate(db, {packageId: 1, gender: 'M', amount: 650, effectiveFrom: '2027-01-01', reason: '  New equipment '});
    const rates = await listFeeRates(db);
    expect(rates).toHaveLength(9);
    expect(findApplicableRate(rates, 'M', 1, '2026-12-31')?.amount).toBe(600);
    const latest = findApplicableRate(rates, 'M', 1, '2027-01-01');
    expect(latest?.amount).toBe(650);
    expect(latest?.reason).toBe('New equipment');
  });

  it('rejects invalid rows at the database level', async () => {
    const db = await freshDatabase();
    await seedDefaultFees(db, '2026-12-17');
    const insert = (gymId: number, packageId: number, gender: string) =>
      db.execute('INSERT INTO fee_rates (gym_id, package_id, gender, amount, effective_from) VALUES (?, ?, ?, 100, ?)', [
        gymId, packageId, gender, '2026-12-17',
      ]);
    await insert(1, 1, 'M');
    await expect(insert(1, 1, 'X')).rejects.toThrow();
    await expect(insert(1, 99, 'M')).rejects.toThrow();
    // Gym 2 cannot point at gym 1's package.
    await expect(insert(2, 1, 'M')).rejects.toThrow();
  });
});
