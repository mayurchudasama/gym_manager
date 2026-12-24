import path from 'node:path';
import {fileURLToPath} from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

export const config = {
  port: Number(process.env.PORT ?? 4000),
  /** Localhost only. The phone reaches it through `adb reverse tcp:4000 tcp:4000`. */
  host: process.env.HOST ?? '127.0.0.1',
  /**
   * MySQL: the main database (admins, gyms, owners, sessions); each gym's data goes in `<name>_gym_<id>`.
   * Set in .env, which `sh scripts/mysql.sh init` writes.
   */
  mysqlUrl: process.env.MYSQL_URL ?? 'mysql://gymserver@127.0.0.1:3307/gym_manager',
  cmsDir: path.join(root, 'cms'),
  adminSessionHours: 12,
  appSessionDays: 90,
  /** Largest request body (a gym's whole data is about 65 KB for 50 members). */
  maxBodyBytes: 10 * 1024 * 1024,
};
