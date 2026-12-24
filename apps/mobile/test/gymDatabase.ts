import {seedDefaultFees} from '../../server/src/gym/repositories/feeRatesRepository.ts';
import type {SqlDatabase} from '../../server/src/gym/types.ts';
import {createGymDatabase} from '../../server/test/node-sqlite.ts';
import {today} from '@gym/domain/dates';

let ready: Promise<SqlDatabase> | null = null;

/**
 * Stands in for the server: an in-memory node:sqlite copy of the server's gym tables with the
 * server's own gym code (apps/server/src/gym), seen as gym 1 (the signed-in owner's gym). Gym data
 * calls in tests run on it (see the gymTransport mock in jest.setup.js), and tests use it to add or check rows.
 */
export function getDatabase(): Promise<SqlDatabase> {
  ready ??= (async () => {
    const db = createGymDatabase();
    await seedDefaultFees(db, today());
    return db;
  })();
  return ready;
}
