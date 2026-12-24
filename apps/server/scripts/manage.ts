/**
 * Command-line tasks for the server owner.
 *
 *   npm run manage -- setup
 *       Creates the first admin (admin@gym.local) with a random password, printed once.
 *   npm run manage -- create-admin <email> <name> [password]
 *   npm run manage -- reset-admin-password <email> [password]
 *   npm run manage -- import <backup.json> --gym "<gym name>" --owner "<owner name>" --username <username> [--password <p>]
 *       Creates a gym and its owner and loads an app backup file into it.
 */
import fs from 'node:fs';

import {GYM_DATA_VERSION, importBackup, parseBackup, type Backup} from '../src/gym/index.ts';
import {deleteUserSessions, generatePassword, hashPassword} from '../src/auth.ts';
import {config} from '../src/config.ts';
import {today} from '../src/dates.ts';
import {connectDatabase} from '../src/db.ts';
import {gymStats} from '../src/gymData.ts';
import {GymAccess} from '../src/gymAccess.ts';

const [command, ...args] = process.argv.slice(2);
const main = await connectDatabase(config.mysqlUrl);
const {db} = main;
const gyms = new GymAccess(main.pool);

const flag = (name: string) => {
  const index = args.indexOf(`--${name}`);
  return index >= 0 ? args[index + 1] : undefined;
};
const fail = (message: string): never => {
  console.error(message);
  process.exit(1);
};
const checkPassword = (value: string) => {
  if (value.length < 8) fail('Password must have at least 8 characters.');
  return value;
};

async function createAdmin(email: string, name: string, given?: string) {
  const login = email.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+$/.test(login)) fail('Give a valid email.');
  if (await db.get('SELECT 1 FROM admins WHERE email = ?', [login])) fail(`Admin ${login} already exists.`);
  const plain = given ? checkPassword(given) : generatePassword();
  await db.run('INSERT INTO admins (email, name, password_hash) VALUES (?, ?, ?)', [login, name, await hashPassword(plain)]);
  console.log(`Admin created.\n  Email:    ${login}\n  Password: ${given ? '(as given)' : plain}`);
}

switch (command) {
  case 'setup': {
    const count = Number((await db.get<{count: number}>('SELECT COUNT(*) AS count FROM admins'))?.count ?? 0);
    if (count > 0) {
      console.log('An admin already exists. Use reset-admin-password if you lost the password.');
      break;
    }
    await createAdmin('admin@gym.local', 'Admin');
    console.log('Keep this password: it is not shown again.');
    break;
  }
  case 'create-admin': {
    const [email, name, given] = args;
    if (!email || !name) fail('Usage: create-admin <email> <name> [password]');
    await createAdmin(email!, name!, given);
    break;
  }
  case 'reset-admin-password': {
    const [email, given] = args;
    if (!email) fail('Usage: reset-admin-password <email> [password]');
    const admin = await db.get<{id: number}>('SELECT id FROM admins WHERE email = ?', [email!.toLowerCase()]);
    if (!admin) fail(`No admin ${email}.`);
    const plain = given ? checkPassword(given) : generatePassword();
    await db.run('UPDATE admins SET password_hash = ? WHERE id = ?', [await hashPassword(plain), admin!.id]);
    await deleteUserSessions(db, 'admin', admin!.id);
    console.log(`Password changed.${given ? '' : `\n  Password: ${plain}`}`);
    break;
  }
  case 'import': {
    const [file] = args;
    const gymName = flag('gym');
    const ownerName = flag('owner');
    const login = flag('username')?.trim().toLowerCase();
    const given = flag('password');
    if (!file || !gymName || !ownerName || !login) {
      fail('Usage: import <backup.json> --gym "<gym name>" --owner "<owner name>" --username <username> [--password <p>]');
    }
    if (!/^[a-z0-9._@-]{3,40}$/.test(login!)) fail('Username: 3-40 characters, letters, digits and . _ @ - only.');
    if (await db.get('SELECT 1 FROM owners WHERE username = ?', [login!])) fail(`Username ${login} is already used.`);
    let snapshot: Backup | undefined;
    try {
      snapshot = parseBackup(fs.readFileSync(file!, 'utf8'), GYM_DATA_VERSION);
    } catch (error) {
      fail(`Cannot import ${file}: ${error instanceof Error ? error.message : String(error)}`);
    }
    const plain = given ? checkPassword(given) : generatePassword();
    const hash = await hashPassword(plain);
    const gymId = await db.transaction(async tx => {
      const id = (await tx.run('INSERT INTO gyms (name) VALUES (?)', [gymName!])).insertId;
      await tx.run('INSERT INTO owners (gym_id, name, username, password_hash) VALUES (?, ?, ?, ?)', [id, ownerName!, login!, hash]);
      return id;
    });
    await gyms.run(gymId, gymDb => importBackup(gymDb, snapshot!));
    const stats = await gymStats(db, gymId, today());
    const counts = Object.entries(snapshot!.tables).map(([table, rows]) => `${table} ${rows.length}`).join(', ');
    console.log(`Imported into gym #${gymId} "${gymName}".\n  Rows: ${counts}\n  Members ${stats.members}, active ${stats.active}, dues ${stats.dues}`);
    console.log(`Owner login for the app:\n  Username: ${login}\n  Password: ${given ? '(as given)' : plain}`);
    break;
  }
  default:
    console.log('Commands: setup | create-admin | reset-admin-password | import. See scripts/manage.ts.');
}
await main.close();
