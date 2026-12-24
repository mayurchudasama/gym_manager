export type SqlValue = string | number | null;
export type SqlRow = Record<string, unknown>;

export type SqlResult = {
  rows: SqlRow[];
  insertId?: number;
  rowsAffected: number;
};

/** A database connection: MySQL on the server (src/gymAccess.ts), node:sqlite in tests. */
export type SqlConnection = {
  execute: (sql: string, params?: SqlValue[]) => Promise<SqlResult>;
  transaction: (work: (tx: Pick<SqlConnection, 'execute'>) => Promise<void>) => Promise<void>;
};

/**
 * What the repositories get: a connection plus the gym they work for. Every gym's rows are in the same
 * tables, so every query must use `gymId` (`WHERE gym_id = ?`, and `gym_id` in every INSERT).
 */
export type SqlExecutor = {
  gymId: number;
  execute: SqlConnection['execute'];
};

export type SqlDatabase = SqlExecutor & {
  transaction: (work: (tx: SqlExecutor) => Promise<void>) => Promise<void>;
};

/** Gives the repositories one gym's view of a connection. */
export function forGym(connection: SqlConnection, gymId: number): SqlDatabase {
  if (!Number.isSafeInteger(gymId) || gymId <= 0) throw new Error(`Bad gym id ${gymId}`);
  return {
    gymId,
    execute: (sql, params) => connection.execute(sql, params),
    transaction: work => connection.transaction(tx => work({gymId, execute: tx.execute})),
  };
}
