# GymManager monorepo — notes

Monorepo since 2026-12-24 (owner's request). Layout and commands are in `README.md`.

- `apps/mobile` — the React Native app. Its notes (business decisions, factory rules): `apps/mobile/CLAUDE.md`.
- `apps/server` — API, CMS, MySQL (was `../GymServer` before 2026-12-24). Notes: `apps/server/README.md`.
- `packages/domain` — `@gym/domain`, the business rules shared by both (was `apps/mobile/src/domain`).
  Import as `@gym/domain/<file>` (no extension), never by a relative path into the package.
- Requirements, SPEC and mockups stay outside the repo: `../gym-context/`, `../gym-inputs/`.

Rules:
- Yarn 3 workspaces from the root; no npm, no package-lock. Ask before adding any dependency.
- `nmHoistingLimits: workspaces` keeps each workspace's node_modules local. Native paths in `apps/mobile/android` and
  `apps/mobile/ios` rely on `apps/mobile/node_modules`; don't turn hoisting on.
- Metro reads `packages/domain` through `watchFolders` + `resolver.nodeModulesPaths` (`apps/mobile/metro.config.js`).
- Jest's root is the monorepo (`apps/mobile/jest.config.js`), so `@gym/domain` tests run with the app's and count in
  coverage. `yarn test:ci` runs Jest from the root because coverage only instruments files under the current folder.
- The server's `.env`, `data/` (MySQL data, dumps) and `vendor/` (MySQL binaries) are git-ignored; never commit them.
- Commit only when the owner asks.
