# GymManager — app repo notes

Offline React Native app for a single gym owner. Requirements, business rules, build order and
mockups live in `../../../gym-context/` (`CLAUDE.md`, `docs/SPEC.md`, `docs/design/*.dc.html`) — read those first.
Rendered mockup PNGs and the factory spec are in `../../../gym-inputs/`.

Scaffolded by Mayur RN Factory (`/Users/mac/VI-Projects/Mayur-RN-Factory`) from
`../../../gym-inputs/project-spec.json`. The factory's rule contracts are copied into `.rn-factory/`.

## Commands
```bash
yarn test            # jest (gym data calls run on an in-memory node:sqlite "server" database, test/gymDatabase.ts)
yarn typecheck
yarn lint
yarn ios:dev / yarn android:dev
```
- CocoaPods needs a UTF-8 locale: `LANG=en_US.UTF-8 bundle exec pod install` (inside `ios/`).
- Android needs `android/local.properties` with `sdk.dir=...` (gitignored) or `ANDROID_HOME`.

## Layout
- This app is `apps/mobile` in the GymManager monorepo (see `../../CLAUDE.md`): `apps/server` = API + CMS + MySQL,
  `packages/domain` = business rules shared by both.
- No `src/db/`: the gym data code (SQL, repositories, migrations) is in `../server/src/gym/` (moved there on
  2026-12-23 at the owner's request). The app has no database of its own.
- `@gym/domain/*` (`../../packages/domain/src/`, no `src/domain` here any more) — pure business logic (fees, dates,
  money), unit-tested, used by both the screens and the server (`../server/src/gym` imports it), plus
  `gymCalls.ts` (the list of server calls with their argument and result types) and `gymErrors.ts` (business errors).
- `src/store/` (zustand) and `src/hooks/` — data loading and screen logic. Screens never touch the DB.
- `src/validation/` — zod form schemas; messages are translation keys.
- `src/screens/<Name>/<Name>Screen.tsx` + `styles.ts`; shared UI in `src/components/`.
- `src/design-system/theme/tokens.ts` — `palette`, `fonts` (use `Fonts.*`, never raw font strings).
- `src/localization/locales/{en,gu}/common.json` — every visible string, both languages kept in sync.

## Factory rules that the validators enforce
- No `StyleSheet.create` in `*Screen.tsx`; import styles from `./styles`.
- No raw text inside `<Text>`, `placeholder`, `accessibilityLabel/Hint` — always `t()`.
- No fetch/axios/storage/`z.object` inside `*Screen.tsx`.
Check with the factory's `dist/web/{styling,localization,architecture}-validation.js`.

## Product decisions not spelled out in SPEC (made in build step 4)
- Money received (renew or Collect due) clears the **oldest** due first; one `payments` row per package it touches.
- Renew prices the package at the rate in effect on the renewal's **start date** (business rule 2), which can be a later date than today.
- Freeze pauses the running package from today for 1–90 days: `end_date` moves out by the days, and packages already
  renewed in advance move with it. Resume early gives back the unused days; resuming on the first day cancels it.
  The window is in `frozen_from`/`frozen_until` (migration 2). "Frozen" is derived from those dates; the `status`
  column is not written.
- "Send receipt on WhatsApp" opens the member's chat with a text receipt (wa.me links cannot carry files); the PDF
  receipt is shared from a payment row.

## Packages (replaces "Fee setup"; differs from SPEC §2 and §3.6)
- The owner adds, edits and deletes packages (optional name, 1–36 months) in the Packages tab. `packages` is a table;
  `fee_rates` and `memberships` refer to it by `package_id`. SPEC's fixed 1/3/6/12 are only the first-launch defaults.
- A membership copies the package's name, months and fee when sold. Editing or deleting a package never changes it.
- Delete sets `is_active = 0`: not sold any more, rows kept for history. The last package cannot be deleted.
- Fees still change only by inserting a `fee_rates` row (tap a price). The edit sheet changes name and length only.
- Show a package with `packageLabel` / `packageShortLabel` from `@gym/domain/packages.ts` (packages/domain), never `fees.package` directly.

## Dashboard definitions (build step 5)
- Member status (list, dashboard) uses the **coverage end** = latest end date of all packages, so a member
  renewed in advance is not "expiring". Member detail still shows the running package's own dates.
- Active members = cover not ended (active, expiring or frozen). New joins = `joined_on` in this month.
  Expired, not renewed = cover ended. Pending dues = sum of dues of every non-archived member.
- Collection = payments by `paid_on` month. Chart = last 6 months, current month lime.
- Gym name is the `gym_name` row in `settings`, edited on the Settings screen (tap the name on the dashboard).
- WhatsApp reminder text follows the app language (SPEC §4), signed with the gym name when set.

## Daily summary notifications (build step 6)
- `@gym/domain/reminders.ts` (packages/domain) plans 30 days by running `buildDashboard` for each day, so counts always match the dashboard.
- `src/services/notifications/dailySummary.ts` cancels and re-creates them on app open and whenever the members store's
  `items` change. New writes that affect end dates must go through that store.
- Time is the `notification_time` setting (default 08:00). Permission is asked once (`notifications_asked`), when the
  first member exists; after that the Settings screen links to the phone's settings.
- Android uses inexact alarms; `SCHEDULE_EXACT_ALARM` is removed in the app manifest.
- The owner must open the app at least once every 30 days for summaries to continue.

## Accounts (build step 7)
- Net profit = payments received (`paid_on`) − expenses (`spent_on`) in the month. Dues are not income until paid.
- "Due" is today's total pending, so it is shown for the current month only.
- Expenses can be edited and deleted (tap the row); dates cannot be in the future. An empty title shows the category name.

## Documents, backup, PIN (build step 8)
- `@gym/domain/documents.ts` (packages/domain) builds receipt / report HTML and CSV; everything typed by people must go through
  `escapeHtml` / `csvCell`. Files are written to `Cache/exports`, which is emptied before each export.
- Backup is one JSON file with every table plus the schema version. Restore validates the file, then replaces all data in
  one transaction. A new migration that adds a NOT NULL column needs a default so older backups still restore; a new
  table must be added to `BACKUP_TABLES`.
- The PIN is in the keychain; the `pin_enabled` device setting (AsyncStorage) only says whether to ask. Backup and
  restore run on the server's gym data; old phone-era backups may still contain `pin_enabled`, `notifications_asked` or
  `last_backup` rows, which a restore skips.
- The app locks on start and after 2 minutes in the background. There is no PIN recovery except reinstall + restore.
- Editing a member changes personal details only; a gender change affects future renewals, never saved fees.

## Online only with the Gym server (`../server`) — the owner chose this over offline + sync
- The app needs a sign-in. The admin creates gym owner logins in the CMS; `AuthGate` shows `LoginScreen` until signed in.
  The token and account are in the keychain (`secure-session.ts`).
- No gym data on the phone. Stores and hooks call `callGym(fn, ...args)` (`src/api/gymApi.ts`), which POSTs
  `/api/app/call`; the server runs that function from `../server/src/gym/rpc.ts` on **MySQL** (owner's choice,
  2026-12-23). All gyms share one database and the same tables; every gym row has `gym_id` (owner's choice,
  2026-12-23, replacing one database per gym). Repositories get `db.gymId` and every query must filter on it /
  insert it. Links are composite foreign keys `(gym_id, x_id)`. Backups carry no gym_id; restore gives rows new ids.
  A new call goes in `@gym/domain/gymCalls.ts` (packages/domain) and in the server's `rpc.ts`; the server's type check fails until both match.
- Business errors (`DuplicateMobileError`, `PaymentExceedsDueError`…, `@gym/domain/gymErrors.ts` (packages/domain)) come back as 422 and are
  rebuilt into the same classes by `deserializeError`, so screens keep their `instanceof` checks. A new error class
  goes in `REBUILD` there.
- The phone keeps only device settings, in AsyncStorage (`src/services/storage/deviceSettings.ts`): `pin_enabled`,
  `notifications_asked`, `last_backup`, `notification_time`. op-sqlite was removed (owner decision 2026-12-23).
- The gym name is only the server's `gyms.name`, set by the admin in the CMS (owner decision 2026-12-23). The app
  reads it from the signed-in account (`useSessionStore` → `account.gymName`, refreshed by `/api/app/me`); there is no
  gym name setting in the app or in the gym data.
- `AuthGate` reloads members and packages when the app comes to the front and every 30 s. A 401 (password reset,
  account disabled) signs out with the `auth.sessionEnded` notice.
- Gym data SQL (`../server/src/gym`) must run on both SQLite (tests only) and MySQL (server): no `COLLATE NOCASE` (use
  `LOWER()`), no `ON CONFLICT`/`INSERT OR`, no `strftime` (pass `new Date().toISOString()`), quote the `key` column as
  `` `key` ``, no `||` for joining text. Gym tables are defined once in `../server/src/gym/schema.ts` (both dialects);
  a change is a new entry in `GYM_MIGRATIONS` plus the same entry in `../server/src/db.ts`, a new column also goes
  in `COLUMNS` of `backupRepository.ts`, and `GYM_DATA_VERSION` goes up when the backup layout changes.
- The server imports `@gym/domain` directly, so it must not import React Native modules, and must type-check under
  the server's `noUncheckedIndexedAccess`.
- Tests: the app's flow tests run the server's gym code on an in-memory SQLite (`test/gymDatabase.ts`, the gymTransport
  mock in `test/jest.setup.js`); that is the only place the app touches `../server`. The gym data unit tests are in
  `../server/test/gym/` (`yarn test` there).
- `API_BASE_URL` is `http://127.0.0.1:4000` in every `.env.*` (phone: `adb reverse tcp:4000 tcp:4000`). Cleartext is allowed
  only for 127.0.0.1 / localhost / 10.0.2.2. Tests mock `gymTransport` to run calls on the test database and mock
  `authApi` (offline by default); full-app tests import `test/signedIn`.

## Deviations from the factory scaffold (intentional)
- `ReliabilityBootstrap` is not mounted (it fetches remote config; the app is offline).
- Push, analytics, crash reporting, payments, deep links, feature flags are disabled in the spec. Auth is our own (Gym server).
- Notifications use `react-native-notify-kit` (maintained Notifee fork), files use `react-native-blob-util`;
  Excel export is CSV (the npm `xlsx` package is outdated and has known vulnerabilities).
