import http from 'node:http';

import {createApp} from './app.ts';
import {config} from './config.ts';
import {connectDatabase, type Database} from './db.ts';
import {GymAccess} from './gymAccess.ts';

let main: Database;
try {
  main = await connectDatabase(config.mysqlUrl);
} catch (error) {
  console.error(`Cannot reach MySQL (${error instanceof Error ? error.message : String(error)}).`);
  console.error('Start it with: sh scripts/mysql.sh start   (first time: sh scripts/mysql.sh init)');
  process.exit(1);
}
const {db, name} = main;
const gyms = new GymAccess(main.pool);

const admins = Number((await db.get<{count: number}>('SELECT COUNT(*) AS count FROM admins'))?.count ?? 0);
const server = http.createServer(createApp(db, gyms));

server.listen(config.port, config.host, () => {
  console.log(`Gym server: http://${config.host === '127.0.0.1' ? 'localhost' : config.host}:${config.port}`);
  console.log(`CMS:        http://localhost:${config.port}/`);
  console.log(`Database:   MySQL ${name}`);
  if (admins === 0) console.log('No admin yet. Run: npm run manage -- setup');
});

const stop = () =>
  server.close(async () => {
    await main.close();
    process.exit(0);
  });
process.on('SIGINT', stop);
process.on('SIGTERM', stop);
