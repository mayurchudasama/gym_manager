import type {Pool, PoolConnection, ResultSetHeader} from 'mysql2/promise';

import {forGym, GYM_TABLES_CHILDREN_FIRST, seedDefaultFees, type SqlConnection, type SqlDatabase, type SqlResult} from './gym/index.ts';
import {today} from './dates.ts';
import type {Db} from './db.ts';

/** The execute/transaction surface the gym repositories are written against, on one MySQL connection. */
function adapt(connection: PoolConnection): SqlConnection {
  const execute: SqlConnection['execute'] = async (sql, params = []) => {
    const [result] = await connection.query(sql, params);
    if (Array.isArray(result)) return {rows: result as SqlResult['rows'], rowsAffected: 0};
    const header = result as ResultSetHeader;
    return {
      rows: [],
      rowsAffected: Number(header.affectedRows),
      insertId: /^\s*insert/i.test(sql) ? Number(header.insertId) : undefined,
    };
  };
  return {
    execute,
    transaction: async work => {
      await connection.beginTransaction();
      try {
        await work({execute});
        await connection.commit();
      } catch (error) {
        await connection.rollback();
        throw error;
      }
    },
  };
}

/**
 * Gym data lives in the main database's shared tables (src/gym/schema.ts); each row carries its gym_id.
 * `run` gives the repositories one gym's view and runs work on a gym one call at a time, like on the phone.
 */
export class GymAccess {
  private queues = new Map<number, Promise<unknown>>();

  constructor(private pool: Pool) {}

  /** Runs `work` for the gym after any earlier work on the same gym has finished. */
  run<T>(gymId: number, work: (db: SqlDatabase) => Promise<T> | T): Promise<T> {
    const previous = this.queues.get(gymId) ?? Promise.resolve();
    const next = previous
      .catch(() => undefined)
      .then(async () => {
        const connection = await this.pool.getConnection();
        try {
          return await work(forGym(adapt(connection), gymId));
        } finally {
          connection.release();
        }
      });
    this.queues.set(gymId, next.catch(() => undefined));
    return next;
  }

  /** A new gym starts with the app's default packages and fees. */
  seed(gymId: number): Promise<boolean> {
    return this.run(gymId, db => seedDefaultFees(db, today()));
  }
}

/** Deletes all of a gym's data rows; call it inside the transaction that deletes the gym. */
export async function deleteGymData(tx: Db, gymId: number): Promise<void> {
  for (const table of GYM_TABLES_CHILDREN_FIRST) await tx.run(`DELETE FROM ${table} WHERE gym_id = ?`, [gymId]);
}
