import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import type {AddressInfo} from 'node:net';
import {after, before, beforeEach, describe, it} from 'node:test';
import {fileURLToPath} from 'node:url';

import os from 'node:os';
import path from 'node:path';

import mysql from 'mysql2/promise';

import {createApp} from '../src/app.ts';
import {hashPassword, loginLimiter} from '../src/auth.ts';
import {config} from '../src/config.ts';
import {connectDatabase, poolOptions, type Database, type Db} from '../src/db.ts';
import {GymAccess} from '../src/gymAccess.ts';
import {withoutIds} from './withoutIds.ts';

/**
 * Needs the local MySQL running (`npm run mysql`). Each run uses its own database
 * (gym_manager_test_<pid>), dropped at the end.
 */
const demoFile = fileURLToPath(new URL('./fixtures/gym-manager-data-2026-12-18.json', import.meta.url));
const demo = JSON.parse(fs.readFileSync(demoFile, 'utf8'));
const cmsDir = fileURLToPath(new URL('../cms', import.meta.url));
const testName = `gym_manager_test_${process.pid}`;

let main: Database;
let db: Db;
let gyms: GymAccess;
let dir = '';
let server: http.Server;
let base = '';

async function dropTestDatabases() {
  const connection = await mysql.createConnection(poolOptions(config.mysqlUrl));
  const [rows] = await connection.query('SELECT SCHEMA_NAME AS name FROM information_schema.SCHEMATA WHERE SCHEMA_NAME LIKE ?', [`${testName}%`]);
  for (const {name} of rows as {name: string}[]) await connection.query(`DROP DATABASE \`${name}\``);
  await connection.end();
}

async function call(method: string, path: string, body?: unknown, token?: string) {
  const response = await fetch(base + path, {
    method,
    headers: {'Content-Type': 'application/json', ...(token ? {Authorization: `Bearer ${token}`} : {})},
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await response.text();
  return {status: response.status, data: text ? JSON.parse(text) : null, headers: response.headers};
}

before(async () => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), 'gym-server-test-'));
  main = await connectDatabase(config.mysqlUrl, testName);
  db = main.db;
  gyms = new GymAccess(main.pool);
  await db.run('INSERT INTO admins (email, name, password_hash) VALUES (?, ?, ?)', ['admin@gym.local', 'Admin', await hashPassword('admin-pass-1')]);
  server = http.createServer(createApp(db, gyms, {cmsDir}));
  await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve));
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});
after(async () => {
  server.close();
  await main.close();
  await dropTestDatabases();
  fs.rmSync(dir, {recursive: true, force: true});
});
beforeEach(() => loginLimiter.reset());

const adminToken = async () => (await call('POST', '/api/admin/login', {email: 'ADMIN@gym.local', password: 'admin-pass-1'})).data.token as string;

describe('admin', () => {
  it('rejects a wrong password and requires a session', async () => {
    assert.equal((await call('POST', '/api/admin/login', {email: 'admin@gym.local', password: 'nope'})).status, 401);
    assert.equal((await call('GET', '/api/admin/dashboard')).status, 401);
    assert.equal((await call('GET', '/api/admin/dashboard', undefined, 'made-up')).status, 401);
  });

  it('locks login for a minute after 5 wrong passwords', async () => {
    for (let i = 0; i < 5; i++) await call('POST', '/api/admin/login', {email: 'admin@gym.local', password: 'nope'});
    const locked = await call('POST', '/api/admin/login', {email: 'admin@gym.local', password: 'admin-pass-1'});
    assert.equal(locked.status, 429);
  });

  it('creates a gym with its owner, generating a password, and refuses a taken username', async () => {
    const token = await adminToken();
    const created = await call('POST', '/api/admin/gyms', {name: 'Shakti Gym', city: 'Surat', owner: {name: 'Nandabhai', username: 'Nanda'}}, token);
    assert.equal(created.status, 200);
    assert.equal(created.data.owner.username, 'nanda');
    assert.equal(typeof created.data.password, 'string');
    assert.equal(created.data.password.length, 12);
    const again = await call('POST', '/api/admin/gyms', {name: 'Other', owner: {name: 'X', username: 'nanda'}}, token);
    assert.equal(again.status, 409);
    const gyms = (await call('GET', '/api/admin/gyms', undefined, token)).data;
    assert.deepEqual(gyms.map((gym: {name: string}) => gym.name), ['Shakti Gym']);
  });

  it('validates fields', async () => {
    const token = await adminToken();
    const bad = await call('POST', '/api/admin/gyms', {name: 'G', owner: {name: 'A', username: 'a b'}}, token);
    assert.equal(bad.status, 400);
    assert.deepEqual(bad.data.fields, {username: 'invalidUsername'});
    const short = await call('POST', '/api/admin/gyms', {name: 'G', owner: {name: 'A', username: 'abc', password: 'short'}}, token);
    assert.deepEqual(short.data.fields, {password: 'tooShort'});
  });
});

describe('owner app (online)', () => {
  let gymId = 0;
  let ownerId = 0;
  let token = '';
  const gymCall = (fn: string, args: unknown[] = [], as = token) => call('POST', '/api/app/call', {fn, args}, as);

  before(async () => {
    const admin = await adminToken();
    const created = await call('POST', '/api/admin/gyms', {name: 'Demo Gym', owner: {name: 'Demo', username: 'demo', password: 'demo-pass-1'}}, admin);
    gymId = created.data.gym.id;
    ownerId = created.data.owner.id;
  });

  it('logs in; a new gym starts with the default packages and no members', async () => {
    const login = await call('POST', '/api/app/login', {username: ' DEMO ', password: 'demo-pass-1'});
    assert.equal(login.status, 200);
    assert.equal(login.data.gym.name, 'Demo Gym');
    token = login.data.token;
    assert.equal((await call('GET', '/api/app/me', undefined, token)).data.owner.username, 'demo');
    assert.deepEqual((await gymCall('listMembersWithMemberships')).data.result, []);
    assert.ok((await gymCall('listPackages')).data.result.length > 0);
    assert.equal((await gymCall('schemaVersion')).data.result, 3);
    assert.equal((await call('POST', '/api/app/call', {fn: 'listPackages', args: []})).status, 401);
  });

  it('the CMS upload puts the data file in, and the app reads exactly those rows', async () => {
    const admin = await adminToken();
    assert.equal((await call('PUT', `/api/admin/gyms/${gymId}/data`, demo, admin)).status, 200);
    const members = (await gymCall('listMembersWithMemberships')).data.result;
    assert.ok(members.length > 0);
    const got = (await call('GET', `/api/admin/gyms/${gymId}/data`, undefined, admin)).data;
    assert.ok(got.tables.members.every((row: object) => !('gym_id' in row)));
    const [expected, actual] = [withoutIds(demo.tables), withoutIds(got.tables)];
    for (const table of Object.keys(demo.tables)) assert.deepEqual(actual[table], expected[table], table);
    assert.equal((await call('PUT', `/api/admin/gyms/${gymId}/data`, {nope: 1}, admin)).status, 400);
  });

  it('saves a new member straight to the server, and returns business errors as 422', async () => {
    const pkg = (await gymCall('listPackages')).data.result[0];
    const input = {name: 'Ravi Patel', mobile: '9000000001', address: null, gender: 'M', packageId: pkg.id, startDate: '2026-12-01', paidNow: 0, mode: 'cash', today: '2026-12-01'};
    const created = await gymCall('createMember', [input]);
    assert.equal(created.status, 200);
    const memberId = created.data.result;
    assert.equal(typeof memberId, 'number');
    assert.equal((await gymCall('getMemberDetail', [memberId])).data.result.member.name, 'Ravi Patel');
    const duplicate = await gymCall('createMember', [{...input, name: 'Someone else'}]);
    assert.equal(duplicate.status, 422);
    assert.deepEqual([duplicate.data.error, duplicate.data.details.name, duplicate.data.details.existingMemberId], ['domainError', 'DuplicateMobileError', memberId]);
    const me = (await call('GET', `/api/admin/gyms/${gymId}`, undefined, await adminToken())).data;
    assert.ok(me.dataUpdatedAt, 'the change time is recorded');
  });

  it('refuses unknown calls and bad arguments', async () => {
    assert.deepEqual([(await gymCall('dropEverything')).status, (await gymCall('dropEverything')).data.error], [400, 'unknownCall']);
    assert.equal((await gymCall('constructor')).status, 400);
    assert.equal((await gymCall('getMemberDetail', [1, 2, 3])).status, 400);
    assert.equal((await call('POST', '/api/app/call', {fn: 'listPackages', args: 'x'}, token)).status, 400);
  });

  it('keeps each gym apart', async () => {
    const admin = await adminToken();
    await call('POST', '/api/admin/gyms', {name: 'Other Gym', owner: {name: 'Other', username: 'other', password: 'other-pass-1'}}, admin);
    const other = (await call('POST', '/api/app/login', {username: 'other', password: 'other-pass-1'})).data.token;
    assert.deepEqual((await gymCall('listMembersWithMemberships', [], other)).data.result, []);
    const mine = (await gymCall('listMembersWithMemberships')).data.result;
    assert.ok(mine.length > 0);
    // Another gym's ids lead nowhere.
    const memberId = mine[0].member.id;
    assert.equal((await gymCall('getMemberDetail', [memberId], other)).data.result, null);
    const pay = await gymCall('collectPayment', [{memberId, amount: 1, mode: 'cash', today: '2026-12-01'}], other);
    assert.deepEqual([pay.status, pay.data.details?.name], [422, 'MemberNotFoundError']);
    // Same mobile number is fine in another gym.
    const pkg = (await gymCall('listPackages', [], other)).data.result[0];
    const twin = {name: 'Twin', mobile: mine[0].member.mobile, address: null, gender: 'M', packageId: pkg.id, startDate: '2026-12-01', paidNow: 0, mode: 'cash', today: '2026-12-01'};
    assert.equal((await gymCall('createMember', [twin], other)).status, 200);
    // A package id from the other gym is refused.
    assert.equal((await gymCall('createMember', [{...twin, mobile: '9111111111', packageId: (await gymCall('listPackages')).data.result[0].id}], other)).status, 422);
  });

  it('shows the gym data in the CMS', async () => {
    const admin = await adminToken();
    const members = (await call('GET', `/api/admin/gyms/${gymId}/members`, undefined, admin)).data;
    assert.equal(members.length, demo.tables.members.length + 1);
    const packages = (await call('GET', `/api/admin/gyms/${gymId}/packages`, undefined, admin)).data;
    assert.equal(packages.length, demo.tables.packages.length);
    const month = demo.tables.payments[0].paid_on.slice(0, 7);
    const payments = (await call('GET', `/api/admin/gyms/${gymId}/payments?month=${month}`, undefined, admin)).data;
    assert.ok(payments.length > 0 && payments.every((p: {paidOn: string}) => p.paidOn.startsWith(month)));
    assert.equal((await call('GET', `/api/admin/gyms/${gymId}/payments?month=2026-13`, undefined, admin)).status, 400);
    const dashboard = (await call('GET', '/api/admin/dashboard', undefined, admin)).data;
    assert.ok(dashboard.totals.members >= members.filter((m: {archived: boolean}) => !m.archived).length);
  });

  it('signs the owner out when disabled, and blocks a disabled login', async () => {
    const admin = await adminToken();
    await call('PUT', `/api/admin/owners/${ownerId}`, {isActive: false}, admin);
    assert.equal((await gymCall('listPackages')).status, 401);
    const login = await call('POST', '/api/app/login', {username: 'demo', password: 'demo-pass-1'});
    assert.deepEqual([login.status, login.data.error], [403, 'accountDisabled']);
    await call('PUT', `/api/admin/owners/${ownerId}`, {isActive: true}, admin);
  });

  it('resets the password: old sessions and password stop working', async () => {
    const admin = await adminToken();
    token = (await call('POST', '/api/app/login', {username: 'demo', password: 'demo-pass-1'})).data.token;
    const reset = await call('POST', `/api/admin/owners/${ownerId}/password`, {}, admin);
    assert.equal(typeof reset.data.password, 'string');
    assert.equal((await call('GET', '/api/app/me', undefined, token)).status, 401);
    assert.equal((await call('POST', '/api/app/login', {username: 'demo', password: 'demo-pass-1'})).status, 401);
    assert.equal((await call('POST', '/api/app/login', {username: 'demo', password: reset.data.password})).status, 200);
  });

  it('deletes a gym only with its exact name, with all its data', async () => {
    const admin = await adminToken();
    const rows = async () => {
      let total = 0;
      for (const table of ['payments', 'memberships', 'fee_rates', 'packages', 'members', 'expenses', 'settings']) {
        total += Number((await db.get<{count: number}>(`SELECT COUNT(*) AS count FROM ${table} WHERE gym_id = ?`, [gymId]))?.count ?? 0);
      }
      return total;
    };
    assert.ok((await rows()) > 0);
    assert.equal((await call('DELETE', `/api/admin/gyms/${gymId}`, {confirmName: 'demo gym'}, admin)).status, 400);
    assert.equal((await call('DELETE', `/api/admin/gyms/${gymId}`, {confirmName: 'Demo Gym'}, admin)).status, 200);
    assert.equal(await rows(), 0);
    assert.equal(await db.get('SELECT 1 FROM owners WHERE id = ?', [ownerId]), undefined);
  });
});

describe('cms files', () => {
  it('serves the CMS with security headers and blocks path tricks', async () => {
    const page = await fetch(`${base}/`);
    assert.equal(page.status, 200);
    assert.match(page.headers.get('content-security-policy') ?? '', /default-src 'self'/);
    const sneaky = await fetch(`${base}/..%2f..%2fpackage.json`);
    assert.notEqual(await sneaky.text(), fs.readFileSync(new URL('../package.json', import.meta.url), 'utf8'));
    assert.equal((await call('GET', '/api/nothing')).status, 404);
  });
});
