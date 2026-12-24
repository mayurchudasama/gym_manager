import type {ISODate} from '@gym/domain/dates';
import {DEFAULT_PACKAGES, GENDERS, type FeeRate, type NewFeeInput} from '@gym/domain/fees';
import type {SqlDatabase, SqlExecutor, SqlRow} from '../types.ts';

function toFeeRate(row: SqlRow): FeeRate {
  const gender = row.gender;
  if (gender !== 'M' && gender !== 'F') throw new Error(`Corrupt fee_rates row ${String(row.id)}`);
  return {
    id: Number(row.id),
    packageId: Number(row.package_id),
    months: Number(row.months),
    packageName: row.package_name == null ? null : String(row.package_name),
    gender,
    amount: Number(row.amount),
    effectiveFrom: String(row.effective_from),
    reason: row.reason == null ? null : String(row.reason),
    createdAt: String(row.created_at),
  };
}

export async function listFeeRates(db: SqlExecutor): Promise<FeeRate[]> {
  const result = await db.execute(
    `SELECT r.id, r.package_id, p.months, p.name AS package_name, r.gender, r.amount, r.effective_from, r.reason, r.created_at
     FROM fee_rates r JOIN packages p ON p.gym_id = r.gym_id AND p.id = r.package_id
     WHERE r.gym_id = ? ORDER BY r.effective_from, r.id`,
    [db.gymId],
  );
  return result.rows.map(toFeeRate);
}

/**
 * Business rule 2: a fee is never updated. Every change is a new row with its
 * own effective_from, so existing memberships keep the rate they were sold at.
 */
export async function insertFeeRate(db: SqlExecutor, input: NewFeeInput): Promise<number> {
  const reason = input.reason?.trim() ? input.reason.trim() : null;
  const result = await db.execute(
    'INSERT INTO fee_rates (gym_id, package_id, gender, amount, effective_from, reason) VALUES (?, ?, ?, ?, ?, ?)',
    [db.gymId, input.packageId, input.gender, input.amount, input.effectiveFrom, reason],
  );
  if (result.insertId == null) throw new Error('Fee rate insert returned no id');
  return result.insertId;
}

/** Seeds docs/SPEC.md §1 packages and fees on first launch. Does nothing once any package exists. */
export async function seedDefaultFees(db: SqlDatabase, effectiveFrom: ISODate): Promise<boolean> {
  const existing = await db.execute('SELECT COUNT(*) AS count FROM packages WHERE gym_id = ?', [db.gymId]);
  if (Number(existing.rows[0]?.count ?? 0) > 0) return false;
  await db.transaction(async tx => {
    for (const {months, fees} of DEFAULT_PACKAGES) {
      const packageId = Number((await tx.execute('INSERT INTO packages (gym_id, months) VALUES (?, ?)', [tx.gymId, months])).insertId);
      for (const gender of GENDERS) {
        await insertFeeRate(tx, {packageId, gender, amount: fees[gender], effectiveFrom, reason: null});
      }
    }
  });
  return true;
}
