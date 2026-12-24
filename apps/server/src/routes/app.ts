import {isGymCall, runGymCall, serializeError} from '../gym/index.ts';
import {createSession, deleteSession, findSession, loginLimiter, verifyOrWaste} from '../auth.ts';
import {config} from '../config.ts';
import {nowText, type Db} from '../db.ts';
import type {GymAccess} from '../gymAccess.ts';
import {asObject, badRequest, bearerToken, HttpError, sendJson, type Context, type Router} from '../http.ts';

type OwnerSession = {id: number; name: string; username: string; gymId: number; gymName: string};

/** Calls that only read: they do not change the gym's "last change" time. */
const isRead = (fn: string) => /^(list|get)/.test(fn) || ['collectionByMonth', 'exportBackup', 'schemaVersion'].includes(fn);

/** Endpoints used by the Gym Manager phone app (gym owners). */
export function registerAppRoutes(router: Router, db: Db, gyms: GymAccess): void {
  const ownerQuery = `SELECT o.id, o.name, o.username, o.password_hash, o.is_active, g.id AS gym_id, g.name AS gym_name, g.is_active AS gym_active
    FROM owners o JOIN gyms g ON g.id = o.gym_id`;
  type Found = {id: number; name: string; username: string; password_hash: string; is_active: number; gym_id: number; gym_name: string; gym_active: number};

  const requireOwner = async (ctx: Context): Promise<OwnerSession> => {
    const id = await findSession(db, 'owner', bearerToken(ctx.req));
    const row = id === null ? undefined : await db.get<Found>(`${ownerQuery} WHERE o.id = ?`, [id]);
    // Disabling an owner or a gym also deletes the sessions; this is a second check.
    if (!row || row.is_active !== 1 || row.gym_active !== 1) throw new HttpError(401, 'unauthorized', 'Please sign in again.');
    return {id: row.id, name: row.name, username: row.username, gymId: row.gym_id, gymName: row.gym_name};
  };
  const describe = (owner: OwnerSession) => ({
    owner: {id: owner.id, name: owner.name, username: owner.username},
    gym: {id: owner.gymId, name: owner.gymName},
  });

  router
    .add('POST', '/api/app/login', async ctx => {
      const body = asObject(ctx.body);
      const login = typeof body.username === 'string' ? body.username.trim().toLowerCase() : '';
      const plain = typeof body.password === 'string' ? body.password : '';
      if (!login || !plain) throw badRequest('invalidInput', 'Enter username and password.');
      const key = `owner:${ctx.ip}:${login}`;
      loginLimiter.check(key);
      const row = await db.get<Found>(`${ownerQuery} WHERE o.username = ?`, [login]);
      if (!(await verifyOrWaste(plain, row?.password_hash)) || !row) {
        loginLimiter.fail(key);
        throw new HttpError(401, 'wrongCredentials', 'Username or password is wrong.');
      }
      loginLimiter.succeed(key);
      // Only after the password is right, so these do not reveal which usernames exist.
      if (row.is_active !== 1) throw new HttpError(403, 'accountDisabled', 'This account is disabled. Contact the administrator.');
      if (row.gym_active !== 1) throw new HttpError(403, 'gymDisabled', 'This gym is disabled. Contact the administrator.');
      await db.run('UPDATE owners SET last_login_at = ? WHERE id = ?', [nowText(), row.id]);
      const token = await createSession(db, 'owner', row.id, config.appSessionDays * 86_400_000);
      return {token, ...describe({id: row.id, name: row.name, username: row.username, gymId: row.gym_id, gymName: row.gym_name})};
    })
    .add('POST', '/api/app/logout', async ctx => {
      await deleteSession(db, bearerToken(ctx.req));
      return {ok: true};
    })
    .add('GET', '/api/app/me', async ctx => describe(await requireOwner(ctx)))
    /**
     * Runs one of the gym data functions (src/gym/rpc.ts) on the owner's gym:
     * {fn, args} → {result}. Business errors (duplicate mobile, payment too large…) come back as
     * 422 {error: 'domainError', details: {name, …}} so the app shows its usual message.
     */
    .add('POST', '/api/app/call', async ctx => {
      const owner = await requireOwner(ctx);
      const body = asObject(ctx.body);
      const fn = body.fn;
      if (!isGymCall(fn)) throw badRequest('unknownCall', 'Unknown call.');
      try {
        const result = await gyms.run(owner.gymId, gymDb => runGymCall(gymDb, fn, body.args ?? []));
        if (!isRead(fn)) await db.run('UPDATE gyms SET data_updated_at = ? WHERE id = ?', [nowText(), owner.gymId]);
        return {result};
      } catch (error) {
        const details = serializeError(error);
        if (details) {
          sendJson(ctx.res, 422, {error: 'domainError', message: details.message, details});
          return undefined;
        }
        if (error instanceof TypeError && error.message.startsWith('Bad arguments')) throw badRequest('invalidInput', error.message);
        throw error;
      }
    });
}
