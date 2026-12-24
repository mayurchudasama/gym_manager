import mysql, {type Pool, type PoolConnection, type ResultSetHeader} from 'mysql2/promise';

import {GYM_MIGRATIONS, NOW_SQL} from './gym/schema.ts';

export {NOW_SQL};

export type Scalar = string | number | null;
export type Row = Record<string, Scalar>;
type Param = Scalar | Scalar[];

/** The small query surface the server uses, on a pool or on one connection (inside a transaction). */
export type Db = {
  all: <T = Row>(sql: string, params?: Param[]) => Promise<T[]>;
  get: <T = Row>(sql: string, params?: Param[]) => Promise<T | undefined>;
  run: (sql: string, params?: Param[]) => Promise<{insertId: number; affectedRows: number}>;
  transaction: <T>(work: (tx: Db) => Promise<T>) => Promise<T>;
};

/**
 * Same settings for every connection: numbers come back as numbers (SUM() is DECIMAL in MySQL),
 * times in UTC, and dates stay strings (the schema keeps ISO dates as text anyway).
 */
export const poolOptions = (url: string, database?: string): mysql.PoolOptions => {
  const parsed = new URL(url);
  // `?socket=/path/mysql.sock`: the local MySQL's own socket. MySQL 8 then accepts the password without TLS.
  const socketPath = parsed.searchParams.get('socket') ?? undefined;
  return {
    ...(socketPath ? {socketPath} : {host: parsed.hostname, port: Number(parsed.port || 3306)}),
    user: decodeURIComponent(parsed.username),
    password: decodeURIComponent(parsed.password),
    database,
    connectionLimit: 10,
    decimalNumbers: true,
    dateStrings: true,
    timezone: 'Z',
    charset: 'utf8mb4_0900_ai_ci',
  };
};

export const databaseName = (url: string) => decodeURIComponent(new URL(url).pathname.replace(/^\//, '')) || 'gym_manager';

/** Database and table names cannot be query parameters; these are always built from known parts. */
export const quoteName = (name: string) => {
  if (!/^[A-Za-z0-9_]+$/.test(name)) throw new Error(`Bad database name: ${name}`);
  return `\`${name}\``;
};

export function wrap(target: Pool | PoolConnection): Db {
  const query = async (sql: string, params: Param[] = []) => (await target.query(sql, params))[0];
  const db: Db = {
    all: async <T>(sql: string, params?: Param[]) => (await query(sql, params)) as T[],
    get: async <T>(sql: string, params?: Param[]) => ((await query(sql, params)) as T[])[0],
    run: async (sql, params) => {
      const header = (await query(sql, params)) as ResultSetHeader;
      return {insertId: Number(header.insertId), affectedRows: Number(header.affectedRows)};
    },
    transaction: async work => {
      // On a single connection we are already inside its transaction.
      if (!('getConnection' in target)) return work(db);
      const connection = await target.getConnection();
      try {
        await connection.beginTransaction();
        const result = await work(wrap(connection));
        await connection.commit();
        return result;
      } catch (error) {
        await connection.rollback();
        throw error;
      } finally {
        connection.release();
      }
    },
  };
  return db;
}

export const nowText = () => new Date().toISOString();

/** Server tables (admins, gyms, owner logins, sign-in sessions) and the gym data tables shared by every gym (gym/schema.ts). */
const MIGRATIONS: string[][] = [
  [
    `CREATE TABLE admins (
      id INT AUTO_INCREMENT PRIMARY KEY,
      email VARCHAR(200) NOT NULL UNIQUE,
      name VARCHAR(100) NOT NULL,
      password_hash VARCHAR(200) NOT NULL,
      created_at VARCHAR(30) NOT NULL DEFAULT ${NOW_SQL}
    )`,
    `CREATE TABLE gyms (
      id INT AUTO_INCREMENT PRIMARY KEY,
      name VARCHAR(100) NOT NULL,
      city VARCHAR(80),
      phone VARCHAR(20),
      is_active TINYINT NOT NULL DEFAULT 1 CHECK (is_active IN (0,1)),
      data_updated_at VARCHAR(30),
      created_at VARCHAR(30) NOT NULL DEFAULT ${NOW_SQL}
    )`,
    `CREATE TABLE owners (
      id INT AUTO_INCREMENT PRIMARY KEY,
      gym_id INT NOT NULL,
      name VARCHAR(100) NOT NULL,
      username VARCHAR(40) NOT NULL UNIQUE,
      password_hash VARCHAR(200) NOT NULL,
      is_active TINYINT NOT NULL DEFAULT 1 CHECK (is_active IN (0,1)),
      last_login_at VARCHAR(30),
      created_at VARCHAR(30) NOT NULL DEFAULT ${NOW_SQL},
      INDEX idx_owners_gym (gym_id),
      FOREIGN KEY (gym_id) REFERENCES gyms(id) ON DELETE CASCADE
    )`,
    `CREATE TABLE sessions (
      token_hash CHAR(64) PRIMARY KEY,
      kind VARCHAR(10) NOT NULL CHECK (kind IN ('admin','owner')),
      user_id INT NOT NULL,
      expires_at BIGINT NOT NULL,
      created_at VARCHAR(30) NOT NULL DEFAULT ${NOW_SQL},
      INDEX idx_sessions_user (kind, user_id)
    )`,
  ],
  // Names may have up to 120 characters (requiredText in http.ts).
  [
    'ALTER TABLE admins MODIFY name VARCHAR(120) NOT NULL',
    'ALTER TABLE gyms MODIFY name VARCHAR(120) NOT NULL',
    'ALTER TABLE owners MODIFY name VARCHAR(120) NOT NULL',
  ],
  // Gym data (members, payments…) in shared tables with gym_id, instead of one database per gym.
  GYM_MIGRATIONS[0]!('mysql'),
];

const schemaVersion = async (db: Db) => {
  await db.run('CREATE TABLE IF NOT EXISTS schema_info (version INT NOT NULL)');
  const row = await db.get<{version: number}>('SELECT version FROM schema_info');
  if (!row) await db.run('INSERT INTO schema_info (version) VALUES (0)');
  return row?.version ?? 0;
};

/** Runs pending migrations. MySQL commits table changes at once, so each step is recorded right after it runs. */
async function migrate(db: Db): Promise<void> {
  let version = await schemaVersion(db);
  while (version < MIGRATIONS.length) {
    for (const sql of MIGRATIONS[version] ?? []) await db.run(sql);
    version += 1;
    await db.run('UPDATE schema_info SET version = ?', [version]);
  }
}

export type Database = {db: Db; pool: Pool; name: string; url: string; close: () => Promise<void>};

/** Connects to MySQL, creates the main database if needed and brings its tables up to date. */
export async function connectDatabase(url: string, name = databaseName(url)): Promise<Database> {
  const setup = await mysql.createConnection({...poolOptions(url), multipleStatements: false});
  try {
    await setup.query(`CREATE DATABASE IF NOT EXISTS ${quoteName(name)} CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci`);
  } finally {
    await setup.end();
  }
  const pool = mysql.createPool(poolOptions(url, name));
  const db = wrap(pool);
  await migrate(db);
  return {db, pool, name, url, close: () => pool.end()};
}
