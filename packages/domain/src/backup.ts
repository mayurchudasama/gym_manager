import {isISODate, type ISODate} from './dates';

/** Every table, parents before children (the order they can be inserted in). */
export const BACKUP_TABLES = ['packages', 'fee_rates', 'members', 'memberships', 'payments', 'expenses', 'settings'] as const;
export type BackupTable = (typeof BACKUP_TABLES)[number];

export type BackupRow = Record<string, string | number | null>;
export type Backup = {
  app: 'gym-manager';
  format: 1;
  /** Database schema version it was made with. */
  schema: number;
  createdOn: ISODate;
  tables: Record<BackupTable, BackupRow[]>;
};

export type BackupProblem = 'notBackup' | 'newerVersion';
export class InvalidBackupError extends Error {
  constructor(public readonly problem: BackupProblem) {
    super(`Invalid backup: ${problem}`);
    this.name = 'InvalidBackupError';
  }
}

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const isRow = (value: unknown): value is BackupRow =>
  isObject(value) &&
  Object.values(value).every(v => v === null || typeof v === 'string' || (typeof v === 'number' && Number.isFinite(v)));

/** Schema version that introduced the packages table. */
const PACKAGES_SCHEMA = 3;

/** Backups made before packages existed name a package only by its length: build the packages they need. */
function addPackages(tables: Record<BackupTable, BackupRow[]>): void {
  const lengths = [...new Set([...tables.fee_rates, ...tables.memberships].map(row => Number(row.months)))].sort((a, b) => a - b);
  const idOf = new Map(lengths.map((months, index) => [months, index + 1]));
  tables.packages = lengths.map((months, index) => ({id: index + 1, name: null, months, is_active: 1}));
  for (const row of [...tables.fee_rates, ...tables.memberships]) row.package_id = idOf.get(Number(row.months)) ?? null;
}

/** Checks a chosen file completely before anything in the database is touched. */
export function parseBackup(text: string, currentSchema: number): Backup {
  let data: unknown;
  try {
    data = JSON.parse(text.replace(/^\uFEFF/, ''));
  } catch {
    throw new InvalidBackupError('notBackup');
  }
  if (!isObject(data) || data.app !== 'gym-manager' || typeof data.format !== 'number' || typeof data.schema !== 'number') {
    throw new InvalidBackupError('notBackup');
  }
  if (data.format > 1 || data.schema > currentSchema) throw new InvalidBackupError('newerVersion');
  const {tables, createdOn} = data;
  const hasPackages = data.schema >= PACKAGES_SCHEMA;
  if (
    typeof createdOn !== 'string' ||
    !isISODate(createdOn) ||
    !isObject(tables) ||
    !BACKUP_TABLES.every(table => {
      if (table === 'packages' && !hasPackages) return true;
      const rows = tables[table];
      return Array.isArray(rows) && rows.every(isRow);
    }) ||
    // Without fee rates nobody could be added or renewed.
    (tables.fee_rates as unknown[]).length === 0
  ) {
    throw new InvalidBackupError('notBackup');
  }
  if (!hasPackages) addPackages(tables as Backup['tables']);
  return data as Backup;
}
