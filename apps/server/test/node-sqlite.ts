// Test-only SQLite backed by Node's built-in node:sqlite, so repository tests run real SQL.
import {DatabaseSync} from 'node:sqlite';

import {GYM_MIGRATIONS} from '../src/gym/schema.ts';
import {forGym, type SqlConnection, type SqlDatabase, type SqlResult, type SqlValue} from '../src/gym/types.ts';

export function createNodeConnection(path = ':memory:'): SqlConnection & {runNow: (sql: string) => void; close: () => void} {
  const db = new DatabaseSync(path);
  let queue: Promise<unknown> = Promise.resolve();

  const run = (sql: string, params: SqlValue[] = []): SqlResult => {
    const rows = db.prepare(sql).all(...params) as Array<Record<string, unknown>>;
    const meta = db.prepare('SELECT last_insert_rowid() AS id, changes() AS changes').get() as {id: number; changes: number};
    const isInsert = /^\s*insert/i.test(sql);
    return {rows, rowsAffected: Number(meta.changes), insertId: isInsert ? Number(meta.id) : undefined};
  };
  const execute: SqlConnection['execute'] = async (sql, params) => run(sql, params);

  return {
    execute,
    transaction: work => {
      // One transaction at a time, like one MySQL connection.
      const next = queue.then(async () => {
        db.exec('BEGIN');
        try {
          await work({execute});
          db.exec('COMMIT');
        } catch (error) {
          db.exec('ROLLBACK');
          throw error;
        }
      });
      queue = next.catch(() => undefined);
      return next;
    },
    runNow: sql => void run(sql),
    close: () => db.close(),
  };
}

export type TestGymDatabase = SqlDatabase & {
  /** Another gym's view of the same tables. */
  gym: (gymId: number) => SqlDatabase;
  close: () => void;
};

/**
 * An in-memory copy of the server's gym tables (src/gym/schema.ts) with gyms 1, 2 and 3,
 * seen as gym 1. No packages yet: tests call seedDefaultFees when they need them.
 */
export function createGymDatabase(): TestGymDatabase {
  const connection = createNodeConnection();
  connection.runNow('PRAGMA foreign_keys = ON');
  connection.runNow('CREATE TABLE gyms (id INTEGER PRIMARY KEY, name TEXT NOT NULL)');
  connection.runNow("INSERT INTO gyms (id, name) VALUES (1, 'Gym 1'), (2, 'Gym 2'), (3, 'Gym 3')");
  for (const migration of GYM_MIGRATIONS) for (const sql of migration('sqlite')) connection.runNow(sql);
  const gym = (gymId: number) => forGym(connection, gymId);
  return {...gym(1), gym, close: connection.close};
}
