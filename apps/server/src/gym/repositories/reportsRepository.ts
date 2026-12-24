import type {ISODate} from '@gym/domain/dates';
import type {SqlExecutor} from '../types.ts';

/** "2026-12" → total rupees received that month, for payments on or after `from`. */
export async function collectionByMonth(db: SqlExecutor, from: ISODate): Promise<Map<string, number>> {
  const result = await db.execute(
    'SELECT substr(paid_on, 1, 7) AS month, SUM(amount) AS total FROM payments WHERE gym_id = ? AND paid_on >= ? GROUP BY month',
    [db.gymId, from],
  );
  return new Map(result.rows.map(row => [String(row.month), Number(row.total ?? 0)]));
}
