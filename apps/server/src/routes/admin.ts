import {
  createSession, deleteSession, deleteUserSessions, findSession, generatePassword, hashPassword, loginLimiter, verifyOrWaste,
  verifyPassword,
} from '../auth.ts';
import {config} from '../config.ts';
import {isMonth, monthOf, today} from '../dates.ts';
import {exportBackup, GYM_DATA_VERSION, importBackup, InvalidBackupError, parseBackup} from '../gym/index.ts';
import {nowText, type Db} from '../db.ts';
import {expensesInMonth, gymStats, memberSummaries, packagesWithFees, paymentsInMonth} from '../gymData.ts';
import {deleteGymData, type GymAccess} from '../gymAccess.ts';
import {
  asObject, badRequest, bearerToken, bool, HttpError, idParam, notFound, password, requiredText, text, type Context, type Router,
} from '../http.ts';

type AdminRow = {id: number; email: string; name: string; password_hash: string};
type GymRow = {
  id: number; name: string; city: string | null; phone: string | null; is_active: number;
  data_updated_at: string | null; created_at: string;
};
type OwnerRow = {
  id: number; gym_id: number; name: string; username: string; password_hash: string; is_active: number;
  last_login_at: string | null; created_at: string;
};

const USERNAME = /^[a-z0-9._@-]{3,40}$/;
/** Usernames are case-insensitive: stored in lower case. A mobile number works too. */
export function username(body: Record<string, unknown>, field = 'username'): string {
  const value = requiredText(body, field, 40).toLowerCase();
  if (!USERNAME.test(value)) throw badRequest('invalidInput', 'Please check the form.', {[field]: 'invalidUsername'});
  return value;
}

const gymView = (gym: GymRow) => ({
  id: gym.id, name: gym.name, city: gym.city, phone: gym.phone, isActive: gym.is_active === 1,
  dataUpdatedAt: gym.data_updated_at, createdAt: gym.created_at,
});
const ownerView = (owner: OwnerRow) => ({
  id: owner.id, gymId: owner.gym_id, name: owner.name, username: owner.username, isActive: owner.is_active === 1,
  lastLoginAt: owner.last_login_at, createdAt: owner.created_at,
});

export function registerAdminRoutes(router: Router, db: Db, gyms: GymAccess): void {
  const requireAdmin = async (ctx: Context): Promise<AdminRow> => {
    const id = await findSession(db, 'admin', bearerToken(ctx.req));
    const admin = id === null ? undefined : await db.get<AdminRow>('SELECT * FROM admins WHERE id = ?', [id]);
    if (!admin) throw new HttpError(401, 'unauthorized', 'Please sign in again.');
    return admin;
  };
  const getGym = async (id: number): Promise<GymRow> => {
    const gym = await db.get<GymRow>('SELECT * FROM gyms WHERE id = ?', [id]);
    if (!gym) throw notFound();
    return gym;
  };
  const getOwner = async (id: number): Promise<OwnerRow> => {
    const owner = await db.get<OwnerRow>('SELECT * FROM owners WHERE id = ?', [id]);
    if (!owner) throw notFound();
    return owner;
  };
  const owners = async (gymId: number) =>
    (await db.all<OwnerRow>('SELECT * FROM owners WHERE gym_id = ? ORDER BY LOWER(name), id', [gymId])).map(ownerView);
  const usernameFree = async (name: string, exceptId = 0) => {
    if (await db.get('SELECT 1 FROM owners WHERE username = ? AND id <> ?', [name, exceptId])) {
      throw new HttpError(409, 'usernameTaken', 'This username is already used.', {username: 'taken'});
    }
  };
  /** Signs out every owner of a gym (gym disabled or deleted). */
  const signOutGym = async (target: Db, gymId: number) => {
    for (const {id} of await target.all<{id: number}>('SELECT id FROM owners WHERE gym_id = ?', [gymId])) {
      await deleteUserSessions(target, 'owner', id);
    }
  };
  const touchGym = (gymId: number) => db.run('UPDATE gyms SET data_updated_at = ? WHERE id = ?', [nowText(), gymId]);
  const addOwner = async (gymId: number, body: Record<string, unknown>) => {
    const name = requiredText(body, 'name');
    const login = username(body);
    const given = body.password === undefined || body.password === '' ? null : password(body);
    await usernameFree(login);
    const plain = given ?? generatePassword();
    const result = await db.run('INSERT INTO owners (gym_id, name, username, password_hash) VALUES (?, ?, ?, ?)', [
      gymId, name, login, await hashPassword(plain),
    ]);
    return {owner: ownerView(await getOwner(result.insertId)), password: given ? null : plain};
  };
  const gymSummary = async (gym: GymRow, date: string) => ({
    ...gymView(gym),
    owners: Number((await db.get<{count: number}>('SELECT COUNT(*) AS count FROM owners WHERE gym_id = ?', [gym.id]))?.count ?? 0),
    stats: await gymStats(db, gym.id, date),
  });
  const allGyms = async (date: string) =>
    Promise.all((await db.all<GymRow>('SELECT * FROM gyms ORDER BY LOWER(name), id')).map(gym => gymSummary(gym, date)));
  const month = (ctx: Context) => {
    const value = ctx.url.searchParams.get('month') ?? monthOf(today());
    if (!isMonth(value)) throw badRequest('invalidInput', 'Month must be YYYY-MM.');
    return value;
  };

  router
    .add('POST', '/api/admin/login', async ctx => {
      const body = asObject(ctx.body);
      const email = requiredText(body, 'email', 200).toLowerCase();
      const plain = typeof body.password === 'string' ? body.password : '';
      const key = `admin:${ctx.ip}:${email}`;
      loginLimiter.check(key);
      const admin = await db.get<AdminRow>('SELECT * FROM admins WHERE email = ?', [email]);
      if (!(await verifyOrWaste(plain, admin?.password_hash)) || !admin) {
        loginLimiter.fail(key);
        throw new HttpError(401, 'wrongCredentials', 'Email or password is wrong.');
      }
      loginLimiter.succeed(key);
      const token = await createSession(db, 'admin', admin.id, config.adminSessionHours * 3_600_000);
      return {token, admin: {id: admin.id, email: admin.email, name: admin.name}};
    })
    .add('POST', '/api/admin/logout', async ctx => {
      await deleteSession(db, bearerToken(ctx.req));
      return {ok: true};
    })
    .add('GET', '/api/admin/me', async ctx => {
      const admin = await requireAdmin(ctx);
      return {id: admin.id, email: admin.email, name: admin.name};
    })
    .add('PUT', '/api/admin/me/password', async ctx => {
      const admin = await requireAdmin(ctx);
      const body = asObject(ctx.body);
      const current = typeof body.currentPassword === 'string' ? body.currentPassword : '';
      if (!(await verifyPassword(current, admin.password_hash))) {
        throw badRequest('invalidInput', 'Current password is wrong.', {currentPassword: 'wrong'});
      }
      const next = password(body, 'newPassword');
      await db.run('UPDATE admins SET password_hash = ? WHERE id = ?', [await hashPassword(next), admin.id]);
      await deleteUserSessions(db, 'admin', admin.id);
      return {token: await createSession(db, 'admin', admin.id, config.adminSessionHours * 3_600_000)};
    })

    .add('GET', '/api/admin/dashboard', async ctx => {
      await requireAdmin(ctx);
      const date = today();
      const list = await allGyms(date);
      const active = list.filter(gym => gym.isActive);
      const total = (key: 'members' | 'active' | 'expiring' | 'expired' | 'dues' | 'collection' | 'expenses' | 'newJoins') =>
        active.reduce((sum, gym) => sum + gym.stats[key], 0);
      return {
        today: date,
        month: monthOf(date),
        totals: {
          gyms: list.length, activeGyms: active.length,
          owners: Number((await db.get<{count: number}>('SELECT COUNT(*) AS count FROM owners'))?.count ?? 0),
          members: total('members'), activeMembers: total('active'), expiring: total('expiring'), expired: total('expired'),
          dues: total('dues'), collection: total('collection'), expenses: total('expenses'), newJoins: total('newJoins'),
        },
        gyms: list,
      };
    })
    .add('GET', '/api/admin/gyms', async ctx => {
      await requireAdmin(ctx);
      return allGyms(today());
    })
    .add('POST', '/api/admin/gyms', async ctx => {
      await requireAdmin(ctx);
      const body = asObject(ctx.body);
      const name = requiredText(body, 'name');
      const city = text(body, 'city', {max: 80});
      const phone = text(body, 'phone', {max: 20});
      const ownerBody = asObject(body.owner ?? {});
      // Check the owner before creating anything, so a bad owner does not leave an empty gym behind.
      username(ownerBody);
      requiredText(ownerBody, 'name');
      if (ownerBody.password !== undefined && ownerBody.password !== '') password(ownerBody);
      await usernameFree(String(ownerBody.username).trim().toLowerCase());
      const gymId = (await db.run('INSERT INTO gyms (name, city, phone) VALUES (?, ?, ?)', [name, city, phone])).insertId;
      try {
        const created = await addOwner(gymId, ownerBody);
        await gyms.seed(gymId);
        return {gym: gymView(await getGym(gymId)), ...created};
      } catch (error) {
        await db.transaction(async tx => {
          await deleteGymData(tx, gymId);
          await tx.run('DELETE FROM gyms WHERE id = ?', [gymId]);
        });
        throw error;
      }
    })
    .add('GET', '/api/admin/gyms/:id', async ctx => {
      await requireAdmin(ctx);
      const gym = await getGym(idParam(ctx.params));
      return {...(await gymSummary(gym, today())), ownerList: await owners(gym.id)};
    })
    .add('PUT', '/api/admin/gyms/:id', async ctx => {
      await requireAdmin(ctx);
      const gym = await getGym(idParam(ctx.params));
      const body = asObject(ctx.body);
      const name = body.name === undefined ? gym.name : requiredText(body, 'name');
      const city = body.city === undefined ? gym.city : text(body, 'city', {max: 80});
      const phone = body.phone === undefined ? gym.phone : text(body, 'phone', {max: 20});
      const active = bool(body, 'isActive') ?? gym.is_active === 1;
      await db.run('UPDATE gyms SET name = ?, city = ?, phone = ?, is_active = ? WHERE id = ?', [name, city, phone, active ? 1 : 0, gym.id]);
      if (!active) await signOutGym(db, gym.id);
      return gymView(await getGym(gym.id));
    })
    .add('DELETE', '/api/admin/gyms/:id', async ctx => {
      await requireAdmin(ctx);
      const gym = await getGym(idParam(ctx.params));
      const body = asObject(ctx.body ?? {});
      // All the gym's data goes with it: the admin must type the gym's name.
      if (text(body, 'confirmName') !== gym.name) throw badRequest('confirmName', 'Type the gym name exactly to delete it.');
      await db.transaction(async tx => {
        await signOutGym(tx, gym.id);
        await deleteGymData(tx, gym.id);
        await tx.run('DELETE FROM gyms WHERE id = ?', [gym.id]);
      });
      return {ok: true};
    })

    .add('GET', '/api/admin/gyms/:id/owners', async ctx => {
      await requireAdmin(ctx);
      return owners((await getGym(idParam(ctx.params))).id);
    })
    .add('POST', '/api/admin/gyms/:id/owners', async ctx => {
      await requireAdmin(ctx);
      return addOwner((await getGym(idParam(ctx.params))).id, asObject(ctx.body));
    })
    .add('PUT', '/api/admin/owners/:id', async ctx => {
      await requireAdmin(ctx);
      const owner = await getOwner(idParam(ctx.params));
      const body = asObject(ctx.body);
      const name = body.name === undefined ? owner.name : requiredText(body, 'name');
      const login = body.username === undefined ? owner.username : username(body);
      if (login !== owner.username) await usernameFree(login, owner.id);
      const active = bool(body, 'isActive') ?? owner.is_active === 1;
      await db.run('UPDATE owners SET name = ?, username = ?, is_active = ? WHERE id = ?', [name, login, active ? 1 : 0, owner.id]);
      if (!active || login !== owner.username) await deleteUserSessions(db, 'owner', owner.id);
      return ownerView(await getOwner(owner.id));
    })
    .add('POST', '/api/admin/owners/:id/password', async ctx => {
      await requireAdmin(ctx);
      const owner = await getOwner(idParam(ctx.params));
      const body = asObject(ctx.body ?? {});
      const given = body.password === undefined || body.password === '' ? null : password(body);
      const plain = given ?? generatePassword();
      await db.run('UPDATE owners SET password_hash = ? WHERE id = ?', [await hashPassword(plain), owner.id]);
      await deleteUserSessions(db, 'owner', owner.id);
      return {password: given ? null : plain};
    })
    .add('DELETE', '/api/admin/owners/:id', async ctx => {
      await requireAdmin(ctx);
      const owner = await getOwner(idParam(ctx.params));
      await deleteUserSessions(db, 'owner', owner.id);
      await db.run('DELETE FROM owners WHERE id = ?', [owner.id]);
      return {ok: true};
    })

    .add('GET', '/api/admin/gyms/:id/members', async ctx => {
      await requireAdmin(ctx);
      return memberSummaries(db, (await getGym(idParam(ctx.params))).id, today());
    })
    .add('GET', '/api/admin/gyms/:id/payments', async ctx => {
      await requireAdmin(ctx);
      const chosen = month(ctx);
      return paymentsInMonth(db, (await getGym(idParam(ctx.params))).id, chosen);
    })
    .add('GET', '/api/admin/gyms/:id/expenses', async ctx => {
      await requireAdmin(ctx);
      const chosen = month(ctx);
      return expensesInMonth(db, (await getGym(idParam(ctx.params))).id, chosen);
    })
    .add('GET', '/api/admin/gyms/:id/packages', async ctx => {
      await requireAdmin(ctx);
      return packagesWithFees(db, (await getGym(idParam(ctx.params))).id, today());
    })
    /** The gym's data as an app backup file. */
    .add('GET', '/api/admin/gyms/:id/data', async ctx => {
      await requireAdmin(ctx);
      return gyms.run((await getGym(idParam(ctx.params))).id, gymDb => exportBackup(gymDb, today()));
    })
    /** Replaces all of the gym's data with an app backup file; the app shows it straight away. */
    .add('PUT', '/api/admin/gyms/:id/data', async ctx => {
      await requireAdmin(ctx);
      const gym = await getGym(idParam(ctx.params));
      try {
        await gyms.run(gym.id, gymDb => importBackup(gymDb, parseBackup(JSON.stringify(ctx.body ?? null), GYM_DATA_VERSION)));
      } catch (error) {
        if (error instanceof InvalidBackupError) throw badRequest(error.problem, error.problem === 'newerVersion' ? 'This file is from a newer app version.' : 'This file is not a Gym Manager backup.');
        throw error;
      }
      await touchGym(gym.id);
      return {ok: true};
    });
}
