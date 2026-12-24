import {describe, it} from 'node:test';

import {createGymDatabase} from '../node-sqlite.ts';
import {InvalidBackupError, parseBackup, type Backup} from '@gym/domain/backup';
import {GYM_DATA_VERSION} from '../../src/gym/schema.ts';
import {insertExpense} from '../../src/gym/repositories/accountsRepository.ts';
import {exportBackup, importBackup} from '../../src/gym/repositories/backupRepository.ts';
import {listFeeRates, seedDefaultFees} from '../../src/gym/repositories/feeRatesRepository.ts';
import {createMember, getMemberDetail, listMembersWithMemberships, updateMember} from '../../src/gym/repositories/membersRepository.ts';
import {freezeMembership} from '../../src/gym/repositories/membershipsRepository.ts';
import {listPackages} from '../../src/gym/repositories/packagesRepository.ts';
import type {SqlDatabase} from '../../src/gym/types.ts';
import {DuplicateMobileError} from '@gym/domain/gymErrors';
import {expect} from '../expect.ts';
import {withoutIds} from '../withoutIds.ts';

// Gym settings rows (the settings table travels in backups).
const setSetting = (db: SqlDatabase, key: string, value: string) =>
  db.execute('INSERT INTO settings (gym_id, `key`, value) VALUES (?, ?, ?)', [db.gymId, key, value]);
const getSetting = async (db: SqlDatabase, key: string) =>
  ((await db.execute('SELECT value FROM settings WHERE gym_id = ? AND `key` = ?', [db.gymId, key])).rows[0]?.value as string | undefined) ??
  null;

async function empty() {
  const db = createGymDatabase();
  await seedDefaultFees(db, '2026-01-01');
  return db;
}
/** Sells the gym's 3-month package. */
const add = async (db: SqlDatabase, name: string, mobile: string) =>
  createMember(db, {
    name, mobile, address: null, gender: 'M', packageId: (await listPackages(db)).find(p => p.months === 3)!.id,
    startDate: '2026-12-01', paidNow: 1000, mode: 'upi', today: '2026-12-01',
  });
/** Gym 2 in the same tables as `db`, with its own default packages. */
async function otherGym(db: Awaited<ReturnType<typeof empty>>) {
  const other = db.gym(2);
  await seedDefaultFees(other, '2026-01-01');
  return other;
}
const sameData = async (a: SqlDatabase, b: SqlDatabase) =>
  expect(withoutIds((await exportBackup(a, '2026-12-18')).tables)).toEqual(withoutIds((await exportBackup(b, '2026-12-18')).tables));
async function withData() {
  const db = await empty();
  const id = await add(db, 'Kiran', '9825012345');
  await freezeMembership(db, {memberId: id, days: 7, today: '2026-12-10'});
  await insertExpense(db, {category: 'rent', title: 'ભાડું', amount: 12000, mode: 'bank', spentOn: '2026-12-01'});
  await setSetting(db, 'notification_time', 'Shakti');
  await setSetting(db, 'pin_enabled', '1');
  return {db, id};
}
const problem = (text: string) => {
  try {
    parseBackup(text, GYM_DATA_VERSION);
    return 'accepted';
  } catch (error) {
    return error instanceof InvalidBackupError ? error.problem : error;
  }
};

describe('backup', () => {
  it('copies everything into another gym, except settings about a phone, and leaves the first gym alone', async () => {
    const {db, id} = await withData();
    const text = JSON.stringify(await exportBackup(db, '2026-12-18'));
    expect(text).not.toContain('pin_enabled');
    expect(text).not.toContain('gym_id');
    const before = withoutIds((await exportBackup(db, '2026-12-18')).tables);

    const other = await otherGym(db);
    await add(other, 'Will be replaced', '9825099999');
    await setSetting(other, 'notifications_asked', '1');
    await importBackup(other, parseBackup(text, GYM_DATA_VERSION));

    await sameData(other, db);
    expect(withoutIds((await exportBackup(db, '2026-12-18')).tables)).toEqual(before);
    const [copy] = await listMembersWithMemberships(other);
    expect(copy?.member.id).not.toBe(id);
    const {member: _a, ...copied} = (await getMemberDetail(other, copy!.member.id))!;
    const {member: _b, ...original} = (await getMemberDetail(db, id))!;
    expect(copied.memberships.map(({id: _, memberId: __, packageId: ___, ...rest}) => rest)).toEqual(
      original.memberships.map(({id: _, memberId: __, packageId: ___, ...rest}) => rest),
    );
    expect(await getSetting(other, 'notification_time')).toBe('Shakti');
    expect(await getSetting(other, 'pin_enabled')).toBeNull();
    expect(await getSetting(other, 'notifications_asked')).toBe('1');
    expect(await getMemberDetail(other, id)).toBeNull();
  });

  it('restores into the same gym', async () => {
    const {db} = await withData();
    const backup = await exportBackup(db, '2026-12-18');
    await add(db, 'Added later', '9825077777');
    await importBackup(db, backup);
    expect(withoutIds((await exportBackup(db, '2026-12-18')).tables)).toEqual(withoutIds(backup.tables));
  });

  it('leaves current data untouched when a row in the file is bad', async () => {
    const {db} = await withData();
    const before = await exportBackup(db, '2026-12-18');
    const broken: Backup = JSON.parse(JSON.stringify(before));
    broken.tables.payments[0]!.membership_id = 999;
    await expect(importBackup(db, broken)).rejects.toBeInstanceOf(InvalidBackupError);
    broken.tables.payments[0]!.membership_id = before.tables.payments[0]!.membership_id!;
    broken.tables.expenses[0]!.amount = -1;
    await expect(importBackup(db, broken)).rejects.toThrow();
    expect(await exportBackup(db, '2026-12-18')).toEqual(before);
  });

  it('reads an older backup without packages and freeze columns, and ignores unknown columns', async () => {
    const {db, id} = await withData();
    const old: Backup = JSON.parse(JSON.stringify(await exportBackup(db, '2026-12-18')));
    old.schema = 1;
    const lengths = new Map(old.tables.packages.map(row => [row.id, row.months]));
    delete (old.tables as Partial<Backup['tables']>).packages;
    for (const row of old.tables.fee_rates) {
      row.months = lengths.get(row.package_id) ?? null;
      delete row.package_id;
    }
    for (const row of old.tables.memberships) {
      delete row.package_id;
      delete row.package_name;
      delete row.frozen_from;
      delete row.frozen_until;
      row['id) VALUES (1); DROP TABLE members; --'] = 1;
    }
    const other = await otherGym(db);
    await importBackup(other, parseBackup(JSON.stringify(old), GYM_DATA_VERSION));
    const packages = await listPackages(other);
    expect(packages.map(p => p.months)).toEqual([1, 3, 6, 12]);
    const [copy] = await listMembersWithMemberships(other);
    expect(copy?.member.id).not.toBe(id);
    expect(copy?.memberships[0]).toMatchObject({frozenFrom: null, packageId: packages[1]!.id, months: 3});
    const fees = (rates: Awaited<ReturnType<typeof listFeeRates>>) => rates.map(({id: _, packageId: __, ...rest}) => rest);
    expect(fees(await listFeeRates(other))).toEqual(fees(await listFeeRates(db)));
    expect(await listMembersWithMemberships(other)).toHaveLength(1);
  });

  it('rejects files that are not a usable backup', async () => {
    const {db} = await withData();
    const good = await exportBackup(db, '2026-12-18');
    expect(problem(JSON.stringify(good))).toBe('accepted');
    expect(problem('hello')).toBe('notBackup');
    expect(problem('null')).toBe('notBackup');
    expect(problem('{"app":"other"}')).toBe('notBackup');
    expect(problem(JSON.stringify({...good, createdOn: 'x'}))).toBe('notBackup');
    expect(problem(JSON.stringify({...good, tables: {...good.tables, members: undefined}}))).toBe('notBackup');
    expect(problem(JSON.stringify({...good, tables: {...good.tables, members: [{id: {}}]}}))).toBe('notBackup');
    expect(problem(JSON.stringify({...good, tables: {...good.tables, fee_rates: []}}))).toBe('notBackup');
    expect(problem(JSON.stringify({...good, schema: 99}))).toBe('newerVersion');
  });
});

describe('updateMember', () => {
  it('changes details, keeps the locked fee, and refuses another member\'s mobile', async () => {
    const db = await empty();
    const id = await add(db, 'Kiran', '9825012345');
    await add(db, 'Jay', '9825011111');
    const change = {id, name: ' Kiran S ', mobile: '9825012345', address: 'Junagadh', gender: 'F' as const};
    await updateMember(db, change);
    const detail = await getMemberDetail(db, id);
    expect(detail?.member).toMatchObject({name: 'Kiran S', address: 'Junagadh', gender: 'F'});
    expect(detail?.memberships[0]?.feeAmount).toBe(1500);
    await expect(updateMember(db, {...change, mobile: '9825011111'})).rejects.toBeInstanceOf(DuplicateMobileError);
  });
});
