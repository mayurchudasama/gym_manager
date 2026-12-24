/**
 * The gym data code: the app's calls (rpc.ts) and the repositories they use. Every gym's rows are in the
 * same MySQL tables, told apart by gym_id (schema.ts). Business rules shared with the app's screens come from
 * @gym/domain (packages/domain, loaded through src/app-code-loader.mjs).
 */
export {isGymCall, runGymCall} from './rpc.ts';
export {GYM_DATA_VERSION, GYM_MIGRATIONS, GYM_TABLES_CHILDREN_FIRST, NOW_SQL} from './schema.ts';
export {seedDefaultFees} from './repositories/feeRatesRepository.ts';
export {exportBackup, importBackup} from './repositories/backupRepository.ts';
export {forGym, type SqlConnection, type SqlDatabase, type SqlExecutor, type SqlResult, type SqlValue} from './types.ts';
export {serializeError} from '@gym/domain/gymErrors';
export type {GymCall} from '@gym/domain/gymCalls';
export {InvalidBackupError, parseBackup, type Backup} from '@gym/domain/backup';
