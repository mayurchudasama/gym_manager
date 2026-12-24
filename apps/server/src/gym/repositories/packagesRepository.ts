import type {ISODate} from '@gym/domain/dates';
import {GENDERS} from '@gym/domain/fees';
import {isPackageMonths, type GymPackage, type NewPackageInput, type PackageUpdate} from '@gym/domain/packages';
import {DuplicatePackageError, LastPackageError} from '@gym/domain/gymErrors';
import type {SqlDatabase, SqlExecutor, SqlRow} from '../types.ts';
import {insertFeeRate} from './feeRatesRepository.ts';

const toPackage = (row: SqlRow): GymPackage => ({
  id: Number(row.id),
  name: row.name == null ? null : String(row.name),
  months: Number(row.months),
  isActive: Number(row.is_active) === 1,
});

const cleanName = (name: string | null): string | null => name?.trim() || null;

/** Every package, deleted ones included, shortest first. */
export async function listPackages(db: SqlExecutor): Promise<GymPackage[]> {
  const result = await db.execute(
    'SELECT id, name, months, is_active FROM packages WHERE gym_id = ? ORDER BY months, name IS NOT NULL, LOWER(name), id',
    [db.gymId],
  );
  return result.rows.map(toPackage);
}

export async function findActivePackage(db: SqlExecutor, id: number): Promise<GymPackage | null> {
  const row = (
    await db.execute('SELECT id, name, months, is_active FROM packages WHERE gym_id = ? AND id = ? AND is_active = 1', [db.gymId, id])
  ).rows[0];
  return row ? toPackage(row) : null;
}

async function check(db: SqlExecutor, name: string | null, months: number, ownId: number | null): Promise<void> {
  if (!isPackageMonths(months)) throw new RangeError('Invalid package length');
  const key = (name ?? '').toLowerCase();
  const clash = (await listPackages(db)).some(
    p => p.isActive && p.id !== ownId && p.months === months && (p.name ?? '').toLowerCase() === key,
  );
  if (clash) throw new DuplicatePackageError();
}

/** Adds a package with its male and female fee, effective from `effectiveFrom`. */
export async function createPackage(db: SqlDatabase, input: NewPackageInput, effectiveFrom: ISODate): Promise<number> {
  let id = 0;
  await db.transaction(async tx => {
    const name = cleanName(input.name);
    await check(tx, name, input.months, null);
    id = Number((await tx.execute('INSERT INTO packages (gym_id, name, months) VALUES (?, ?, ?)', [tx.gymId, name, input.months])).insertId);
    for (const gender of GENDERS) {
      await insertFeeRate(tx, {packageId: id, gender, amount: input.fees[gender], effectiveFrom, reason: null});
    }
  });
  return id;
}

/** Changes what is sold from now on; memberships keep the name, length and fee they were sold with. */
export async function updatePackage(db: SqlDatabase, input: PackageUpdate): Promise<void> {
  await db.transaction(async tx => {
    const name = cleanName(input.name);
    await check(tx, name, input.months, input.id);
    await tx.execute('UPDATE packages SET name = ?, months = ? WHERE gym_id = ? AND id = ? AND is_active = 1', [
      name,
      input.months,
      tx.gymId,
      input.id,
    ]);
  });
}

/** Takes a package off sale. The row stays, because memberships and the fee history refer to it. */
export async function deletePackage(db: SqlDatabase, id: number): Promise<void> {
  await db.transaction(async tx => {
    const others = await tx.execute('SELECT COUNT(*) AS count FROM packages WHERE gym_id = ? AND is_active = 1 AND id <> ?', [tx.gymId, id]);
    if (Number(others.rows[0]?.count ?? 0) === 0) throw new LastPackageError();
    await tx.execute('UPDATE packages SET is_active = 0 WHERE gym_id = ? AND id = ?', [tx.gymId, id]);
  });
}
