# Gym Manager (monorepo)

Everything for Gym Manager in one repo: the phone app, the server with its admin CMS, and the business rules both use.

```
apps/
  mobile/     React Native app for the gym owner (Android, iOS)            -> apps/mobile/CLAUDE.md
  server/     API + admin CMS + its own MySQL (127.0.0.1:3307)             -> apps/server/README.md
packages/
  domain/     @gym/domain: fees, dates, members, packages, the server call list, business errors
```

- Yarn 3 workspaces (`packageManager: yarn@3.6.4`, Node 22). Run `yarn install` once at the root.
- Each app keeps its own `node_modules` (`nmHoistingLimits: workspaces` in `.yarnrc.yml`), so the Android and iOS
  builds find React Native in `apps/mobile/node_modules` as before.
- `@gym/domain` is plain TypeScript with no build step. The app's Metro and Jest read it directly; the server's Node
  loads it through the workspace link. It must not import React Native.

## Everyday commands (from the root)

```bash
yarn mysql            # MySQL for the server (keep this terminal open); stop: yarn mysql:stop
yarn server:start     # API + CMS on http://localhost:4000
yarn start            # Metro for the app
yarn android:dev      # build and install the dev app on the phone
yarn phpmyadmin       # phpMyAdmin on http://localhost:8080

yarn typecheck        # app + server
yarn test             # app tests (includes @gym/domain) + server tests (MySQL must be running)
yarn lint             # app
```

Any other script: `yarn mobile <script>` or `yarn server <script>`, e.g. `yarn mobile devApk`, `yarn server manage setup`.
