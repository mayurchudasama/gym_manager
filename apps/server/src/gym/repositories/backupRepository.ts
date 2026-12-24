import {
  BACKUP_TABLES,
  InvalidBackupError,
  type Backup,
  type BackupRow,
  type BackupTable,
} from '@gym/domain/backup';
import type {ISODate} from '@gym/domain/dates';
import {GYM_DATA_VERSION, GYM_TABLES_CHILDREN_FIRST} from '../schema.ts';
import type {SqlDatabase, SqlValue} from '../types.ts';

/** Settings about a phone, not the gym: never exported, and kept as they are on restore. */
const DEVICE_SETTINGS = ['pin_enabled', 'notifications_asked', 'last_backup'];
const isDeviceSetting = (row: BackupRow) => DEVICE_SETTINGS.includes(String(row.key));

/**
 * Columns a backup may fill, besides `id` (and never `gym_id`). Column names come from this list, never from the file.
 * A column missing in an older backup gets its default. A new gym column must be added here.
 */
const COLUMNS: Record<BackupTable, readonly string[]> = {
  packages: ['name', 'months', 'is_active', 'created_at'],
  fee_rates: ['package_id', 'gender', 'amount', 'effective_from', 'reason', 'created_at'],
  members: [
    'name', 'mobile', 'address', 'gender', 'dob', 'photo_uri', 'emergency_contact', 'health_note', 'joined_on', 'is_archived',
    'created_at', 'updated_at',
  ],
  memberships: [
    'member_id', 'package_id', 'package_name', 'months', 'fee_amount', 'fee_rate_id', 'start_date', 'end_date', 'freeze_days',
    'status', 'created_at', 'frozen_from', 'frozen_until',
  ],
  payments: ['member_id', 'membership_id', 'amount', 'mode', 'paid_on', 'note'],
  expenses: ['category', 'title', 'amount', 'mode', 'spent_on', 'note'],
  settings: ['key', 'value'],
};

/** Columns that point at another table's `id`. */
const LINKS: Partial<Record<BackupTable, Record<string, BackupTable>>> = {
  fee_rates: {package_id: 'packages'},
  memberships: {member_id: 'members', package_id: 'packages', fee_rate_id: 'fee_rates'},
  payments: {member_id: 'members', membership_id: 'memberships'},
};

export async function exportBackup(db: SqlDatabase, createdOn: ISODate): Promise<Backup> {
  const tables = {} as Record<BackupTable, BackupRow[]>;
  await db.transaction(async tx => {
    for (const table of BACKUP_TABLES) {
      const order = table === 'settings' ? '`key`' : 'id';
      const result = await tx.execute(`SELECT * FROM ${table} WHERE gym_id = ? ORDER BY ${order}`, [tx.gymId]);
      const rows = result.rows.map(({gym_id: _gym, ...row}) => row as BackupRow);
      tables[table] = table === 'settings' ? rows.filter(row => !isDeviceSetting(row)) : rows;
    }
  });
  return {app: 'gym-manager', format: 1, schema: GYM_DATA_VERSION, createdOn, tables};
}

/**
 * Replaces all of the gym's data with the backup in one transaction: if any row is refused (broken link,
 * bad value) everything stays as it was. Rows get new ids, because other gyms share the tables; links between
 * rows are moved to the new ids.
 */
export async function importBackup(db: SqlDatabase, backup: Backup): Promise<void> {
  await db.transaction(async tx => {
    const marks = DEVICE_SETTINGS.map(() => '?').join(', ');
    for (const table of GYM_TABLES_CHILDREN_FIRST) {
      if (table === 'settings') {
        await tx.execute(`DELETE FROM settings WHERE gym_id = ? AND \`key\` NOT IN (${marks})`, [tx.gymId, ...DEVICE_SETTINGS]);
      } else {
        await tx.execute(`DELETE FROM ${table} WHERE gym_id = ?`, [tx.gymId]);
      }
    }

    const newIds = new Map<BackupTable, Map<number, number>>();
    for (const table of BACKUP_TABLES) {
      const links = LINKS[table] ?? {};
      const ids = new Map<number, number>();
      newIds.set(table, ids);
      const rows = table === 'settings' ? backup.tables[table] : [...backup.tables[table]].sort((a, b) => Number(a.id) - Number(b.id));
      for (const row of rows) {
        if (table === 'settings' && isDeviceSetting(row)) continue;
        const used = COLUMNS[table].filter(column => Object.prototype.hasOwnProperty.call(row, column));
        const values = used.map((column): SqlValue => {
          const value = row[column] ?? null;
          const target = links[column];
          if (!target || value === null) return value;
          const moved = newIds.get(target)?.get(Number(value));
          if (moved === undefined) throw new InvalidBackupError('notBackup');
          return moved;
        });
        const result = await tx.execute(
          `INSERT INTO ${table} (gym_id, ${used.map(column => `\`${column}\``).join(', ')}) VALUES (?, ${used.map(() => '?').join(', ')})`,
          [tx.gymId, ...values],
        );
        if (table !== 'settings') {
          const oldId = Number(row.id);
          if (!Number.isSafeInteger(oldId) || ids.has(oldId) || result.insertId === undefined) throw new InvalidBackupError('notBackup');
          ids.set(oldId, result.insertId);
        }
      }
    }
  });
}
