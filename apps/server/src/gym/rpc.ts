/**
 * Everything the app may ask the Gym server to do with a gym's data. The list of calls and their
 * argument and result types is the app's contract (@gym/domain/gymCalls, packages/domain/src/gymCalls.ts); `satisfies`
 * below makes the type check fail if this file stops matching it.
 *
 * POST /api/app/call {fn, args} runs one of these for the owner's gym (src/routes/app.ts); `db` only sees that gym's rows.
 */
import {parseBackup} from '@gym/domain/backup';
import type {CallArgs, CallResult, GymCall} from '@gym/domain/gymCalls';
import {deleteExpense, insertExpense, listExpenses, listIncome, updateExpense} from './repositories/accountsRepository.ts';
import {exportBackup, importBackup} from './repositories/backupRepository.ts';
import {insertFeeRate, listFeeRates} from './repositories/feeRatesRepository.ts';
import {createMember, getMemberDetail, listMembersWithMemberships, updateMember} from './repositories/membersRepository.ts';
import {collectPayment, freezeMembership, renewMembership, resumeMembership} from './repositories/membershipsRepository.ts';
import {createPackage, deletePackage, listPackages, updatePackage} from './repositories/packagesRepository.ts';
import {collectionByMonth} from './repositories/reportsRepository.ts';
import {GYM_DATA_VERSION} from './schema.ts';
import type {SqlDatabase} from './types.ts';

type Handlers = {[F in GymCall]: (db: SqlDatabase, ...args: CallArgs<F>) => Promise<CallResult<F>>};

export const gymCalls = {
  listMembersWithMemberships: db => listMembersWithMemberships(db),
  getMemberDetail: (db, memberId) => getMemberDetail(db, memberId),
  createMember: (db, input) => createMember(db, input),
  updateMember: (db, input) => updateMember(db, input),
  renewMembership: (db, input) => renewMembership(db, input),
  collectPayment: (db, input) => collectPayment(db, input),
  freezeMembership: (db, input) => freezeMembership(db, input),
  resumeMembership: (db, input) => resumeMembership(db, input),

  listFeeRates: db => listFeeRates(db),
  insertFeeRate: (db, input) => insertFeeRate(db, input),
  listPackages: db => listPackages(db),
  createPackage: (db, input, effectiveFrom) => createPackage(db, input, effectiveFrom),
  updatePackage: (db, input) => updatePackage(db, input),
  deletePackage: (db, id) => deletePackage(db, id),

  listIncome: (db, month) => listIncome(db, month),
  listExpenses: (db, month) => listExpenses(db, month),
  insertExpense: (db, input) => insertExpense(db, input),
  updateExpense: (db, id, input) => updateExpense(db, id, input),
  deleteExpense: (db, id) => deleteExpense(db, id),
  collectionByMonth: async (db, from) => [...(await collectionByMonth(db, from)).entries()],

  exportBackup: (db, createdOn) => exportBackup(db, createdOn),
  // The file comes from the network: checked again here before anything is replaced.
  importBackup: (db, backup) => importBackup(db, parseBackup(JSON.stringify(backup), GYM_DATA_VERSION)),
  schemaVersion: async _db => GYM_DATA_VERSION,
} satisfies Handlers;

export const isGymCall = (name: unknown): name is GymCall =>
  typeof name === 'string' && Object.prototype.hasOwnProperty.call(gymCalls, name);

/** Runs one call. `args` comes from the network: arrays only, never more arguments than the function takes. */
export async function runGymCall(db: SqlDatabase, fn: GymCall, args: unknown): Promise<unknown> {
  const call = gymCalls[fn] as (db: SqlDatabase, ...rest: unknown[]) => Promise<unknown>;
  if (!Array.isArray(args) || args.length > call.length - 1) throw new TypeError(`Bad arguments for ${fn}`);
  return call(db, ...args);
}
