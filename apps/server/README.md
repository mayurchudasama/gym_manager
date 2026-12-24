# Gym Server

Backend API and admin CMS for the Gym Manager app. This is `apps/server` in the GymManager monorepo (app: `../mobile`,
shared business rules: `../../packages/domain`, imported as `@gym/domain/...`).

- **Node 22.13+** with one package, `mysql2` (installed by `yarn install` at the monorepo root).
- **Database: MySQL 8.4**, kept inside this folder (`vendor/mysql`, data in `data/mysql`, both git-ignored) and
  listening on `127.0.0.1:3307`, so it does not touch any other MySQL on the computer (3306).
  - One database, `gym_manager`: admins, gyms, owner logins, sessions, and the gym data tables (members, memberships,
    payments, expenses, packages, fee_rates, settings) shared by every gym. Each gym data row has a `gym_id`.
  - Passwords for MySQL are in `.env` (written by `yarn mysql:init`, readable only by you).
- **CMS:** plain HTML/JS in `cms/`, served by the same server at http://localhost:4000/.
- Listens on `127.0.0.1` only, so other computers on the network cannot reach it.

## Run

```bash
(cd ../.. && yarn install)     # once, at the monorepo root
yarn mysql:init                # first time: creates data/mysql, the gymserver MySQL user and .env
yarn mysql                     # MySQL (keep this terminal open), stop with: yarn mysql:stop
yarn manage setup              # first time: creates admin@gym.local and prints its password once
yarn start                     # http://localhost:4000  (CMS)  and  /api/...
```

Use Node 22 (`nvm use 22`). `yarn dev` restarts the server on file changes. `sh scripts/mysql.sh shell` opens the
MySQL command line (`SELECT * FROM members WHERE gym_id = 1;` for one gym's members).

**phpMyAdmin:** `yarn phpmyadmin`, then open http://localhost:8080. PHP and phpMyAdmin come from Homebrew
(`brew install php phpmyadmin`). `/usr/local/etc/phpmyadmin.config.inc.php` connects through `data/mysql.sock` and reads
the gymserver login from `.env`, so it signs in without a password prompt. It only listens on 127.0.0.1. Changes
made there are real; edit gym data in the app or the CMS.

If `vendor/mysql` is missing, unpack the macOS archive of MySQL 8.4 from https://dev.mysql.com/downloads/mysql/
there (folder name `mysql`).

**Backup:** stop the server and MySQL (`yarn mysql:stop`), then copy `data/mysql`. Or download each gym's data file
from the CMS.

### Phone (USB)

The app calls `http://127.0.0.1:4000` (`API_BASE_URL` in `../mobile/.env.*`). Forward that port to the phone:

```bash
adb reverse tcp:4000 tcp:4000   # run again after every USB reconnect
```

The Android emulator can use `http://10.0.2.2:4000` instead. Plain HTTP is allowed only for 127.0.0.1, localhost
and 10.0.2.2 (`../mobile/android/app/src/*/res/xml/network_security_config.xml`). A real server needs HTTPS and a new
`API_BASE_URL`.

## Commands

```bash
yarn manage setup
yarn manage create-admin <email> "<name>" [password]
yarn manage reset-admin-password <email> [password]
yarn manage import <backup.json> --gym "<gym name>" --owner "<owner name>" --username <username> [--password <p>]
yarn test         # API tests on throwaway gym_manager_test_* MySQL databases (MySQL must be running) + gym data tests (test/gym)
yarn typecheck
```

Passwords left out are generated and printed once. They are stored as scrypt hashes.

## How it fits together

| Who | Signs in with | Can |
|---|---|---|
| Admin (you) | email + password in the CMS | add gyms, add/edit/disable/delete owner logins, reset passwords, view every gym's members, payments, expenses, packages, download or upload a gym's data file |
| Gym owner | username + password in the app | use the app on their own gym's data |

Every gym's rows are in the same tables, told apart by `gym_id` (the usual way for an app with many customers).
An owner only ever reaches their own gym:
- the server takes the gym from the owner's login, never from the app, and every query filters on `gym_id`;
- links between rows are foreign keys that include `gym_id` (`(gym_id, member_id) → members(gym_id, id)`), so the
  database itself refuses a payment or membership that points at another gym's member or package;
- a mobile number is unique within a gym, not across gyms.

A gym data file (CMS download/upload, app backup) has no `gym_id` and no fixed ids: on upload the rows get new ids
and the links between them are moved along. Deleting a gym deletes all of its rows.

### Online only

The app keeps no gym data on the phone. Every screen reads from the server and every action (add member, collect
payment, expense…) is saved on the server at once, so the CMS and every phone of that gym always see the same data.
The app needs a connection; without one it shows an error and nothing is saved. The phone keeps only its own
settings (PIN lock, reminder time).

The gym data code lives here, in `src/gym/`: `rpc.ts` (the calls the app may make: the app sends `{fn, args}` and
gets `{result}`), `repositories/` (the SQL) and `schema.ts` (the tables). The list of calls and their types is
`@gym/domain/gymCalls` (`../../packages/domain/src/gymCalls.ts`); the type check fails if `rpc.ts` stops matching it.
Business rules used by both the app's screens and the server are in `@gym/domain` (`../../packages/domain`). Node
loads that TypeScript as-is through the workspace link; `src/app-code-loader.mjs` adds the `.ts` its imports leave out.

The SQL is plain enough for both MySQL (here) and SQLite (tests: `test/gym/`, and the app's screen tests).
`src/gym/schema.ts` builds the gym tables for both; on the server they are migration 3 of `src/db.ts`. To change a gym
table later, add a migration to `GYM_MIGRATIONS` there and list it in `src/db.ts` too. `src/gymAccess.ts` gives the
repositories one gym's view (`forGym`) and runs one call per gym at a time.

Until 2026-12-23 each gym had its own database (`gym_manager_gym_<id>`). Its data was copied into the shared tables
with the same ids; a dump from before the change is in `data/backups/`.

The app reloads members and packages when it comes to the front and every 30 seconds, so changes made on another
phone or in the CMS show up without restarting it.

Disabling an owner or a gym, changing a username or resetting a password signs that owner out of the app at their
next request.

### Limits of this version

- The CMS shows gym data but does not edit members or payments one by one (owners do that in the app). The admin
  can replace a gym's whole data by uploading a backup file.
- Gym data is not kept on the phone, so nothing works without a connection to the server.

## API

Admin (`Authorization: Bearer <token>` from login, valid 12 hours):

```
POST /api/admin/login                {email, password}
POST /api/admin/logout
GET  /api/admin/me
PUT  /api/admin/me/password          {currentPassword, newPassword}
GET  /api/admin/dashboard
GET  /api/admin/gyms                 POST /api/admin/gyms {name, city?, phone?, owner: {name, username, password?}}
GET  /api/admin/gyms/:id             PUT  /api/admin/gyms/:id {name?, city?, phone?, isActive?}
DELETE /api/admin/gyms/:id           {confirmName}
GET  /api/admin/gyms/:id/owners      POST /api/admin/gyms/:id/owners {name, username, password?}
PUT  /api/admin/owners/:id           {name?, username?, isActive?}
POST /api/admin/owners/:id/password  {password?}
DELETE /api/admin/owners/:id
GET  /api/admin/gyms/:id/members | packages | payments?month=YYYY-MM | expenses?month=YYYY-MM
GET  /api/admin/gyms/:id/data        (backup file)     PUT /api/admin/gyms/:id/data (backup file)
```

App (token valid 90 days):

```
POST /api/app/login   {username, password}  → {token, owner, gym}
POST /api/app/logout
GET  /api/app/me      → {owner, gym}
POST /api/app/call    {fn, args}  → {result}
                      | 422 {error: 'domainError', details: {name, …}}   (duplicate mobile, payment too large…)
                      | 400 unknownCall / invalidInput
```

Errors are `{error: '<code>', message, fields?}`. Five wrong passwords for the same name lock that login for a minute.
