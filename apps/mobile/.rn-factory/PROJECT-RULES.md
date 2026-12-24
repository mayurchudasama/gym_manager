# React Native Project — Codex Development Rules

## 1. Purpose

You are an AI coding assistant working on a production-grade React Native application.

You MUST follow the architecture, folder structure, coding standards, naming conventions, and development rules defined in this document.

Before creating, modifying, moving, or deleting files, understand the existing project structure and follow these rules.

Do not introduce a different architecture or folder structure unless explicitly requested.

---

# 2. Core Architecture

Use a **Feature-Based + Layered Architecture**.

The main source structure MUST follow:

```text
src/
├── app/
├── features/
├── components/
├── services/
├── hooks/
├── utils/
├── constants/
├── theme/
├── localization/
├── assets/
└── types/
```

---

# 3. Folder Responsibilities

## 3.1 `src/app/`

Contains application-level configuration.

```text
app/
├── navigation/
├── providers/
└── store/
```

### navigation/

Contains all navigation configuration.

```text
navigation/
├── RootNavigator.tsx
├── AuthNavigator.tsx
├── AppNavigator.tsx
└── navigation.types.ts
```

Do not place feature-specific business logic inside navigation files.

Navigation files should only handle:

* Navigation configuration
* Route definitions
* Navigation guards
* Navigation types

---

## 3.2 `src/features/`

This is the most important folder.

Every major application feature MUST have its own folder.

Example:

```text
features/
├── auth/
├── home/
├── profile/
├── settings/
└── notifications/
```

Each feature SHOULD follow:

```text
feature/
├── api/
├── components/
├── hooks/
├── screens/
├── types/
└── utils/
```

Example:

```text
features/auth/
├── api/
│   └── authApi.ts
├── components/
│   └── LoginForm.tsx
├── hooks/
│   └── useAuth.ts
├── screens/
│   ├── LoginScreen.tsx
│   └── RegisterScreen.tsx
├── types/
│   └── auth.types.ts
└── utils/
```

### Rule

If code is specific to one feature, keep it inside that feature.

DO NOT unnecessarily move feature-specific code into global folders.

---

# 4. Feature vs Shared Code

Follow this rule strictly:

> Feature-specific code → `features/<feature>/`

> Reusable application-wide code → shared folders

Example:

```text
features/auth/components/LoginButton.tsx
```

if it is only used by authentication.

But:

```text
components/common/Button/Button.tsx
```

if the button is reusable throughout the application.

## 4.1 Testable screen boundary

Route-level screens are composition layers, not business-logic containers.

```text
Screen / Component
├── renders localized, accessible UI
├── owns ephemeral presentation state
└── delegates user intent
      ↓
Feature use-case / custom hook
├── orchestrates the workflow
├── calls validation and feature services
├── coordinates query/cache/session state
└── returns a typed view model and typed actions
      ↓
Feature service / repository
└── communicates through shared infrastructure
```

A screen may own focus, modal visibility, selected visual state, scroll position,
and small handlers that only call an injected hook action. It MUST NOT directly:

* call `fetch`, Axios, the central API client, or backend endpoints;
* declare TanStack Query queries/mutations;
* define Zod schemas or reusable validation/business rules;
* read or write tokens, credentials, or persistent storage;
* transform transport DTOs into domain/view models;
* implement multi-step workflows, retry policy, cache invalidation, analytics,
  permissions, or notification orchestration;
* combine validation, API, session, navigation, and state updates in one handler.

Place reusable workflow logic in a feature hook/use-case, pure domain decisions in
feature utilities/domain modules, transport in feature services, and persistence
behind a typed storage/session abstraction. Keep these units usable in tests
without rendering a screen.

---

# 5. `src/components/`

Contains reusable UI components.

Structure:

```text
components/
├── common/
└── layout/
```

Example:

```text
components/common/
├── Button/
├── Input/
├── Loader/
├── Header/
├── Modal/
├── EmptyState/
└── ErrorView/
```

Each reusable component SHOULD have its own folder.

Example:

```text
Button/
├── Button.tsx
├── Button.styles.ts
├── Button.types.ts
└── index.ts
```

Avoid creating a huge `components.ts` file containing unrelated components.

---

# 6. `src/services/`

Contains infrastructure and external-service integrations.

```text
services/
├── api/
├── storage/
├── analytics/
├── notifications/
└── permissions/
```

Examples:

```text
services/api/axios.ts
services/api/interceptors.ts
services/api/endpoints.ts

services/storage/storage.ts

services/analytics/analytics.ts

services/notifications/notifications.ts

services/permissions/permissions.ts
```

Business logic MUST NOT be tightly coupled to third-party libraries.

Create abstraction/service layers where appropriate.

For example:

```text
components/screens
        ↓
feature hooks
        ↓
feature API/service
        ↓
services/api
        ↓
backend
```

---

# 7. API Rules

All API communication MUST go through the centralized API layer.

Do not create random Axios/fetch instances inside screens.

BAD:

```ts
const response = await axios.get(...)
```

inside a screen.

GOOD:

```ts
const response = await authApi.login(...)
```

API configuration belongs in:

```text
src/services/api/
```

Feature-specific API methods belong in:

```text
src/features/<feature>/api/
```

Example:

```text
features/auth/api/authApi.ts
features/profile/api/profileApi.ts
```

---

# 8. State Management

Use the project's configured state management solution.

If Zustand is configured:

```text
app/store/
├── index.ts
├── authStore.ts
├── userStore.ts
└── appStore.ts
```

If Redux Toolkit is configured:

```text
app/store/
├── index.ts
├── rootReducer.ts
└── slices/
    ├── authSlice.ts
    ├── userSlice.ts
    └── appSlice.ts
```

Do not introduce Redux if the project uses Zustand.

Do not introduce Zustand if the project uses Redux.

Do not add another state-management library without explicit approval.

---

# 9. Server State

If TanStack Query is installed/configured, use it for server/API state.

Use TanStack Query for:

* API fetching
* Caching
* Refetching
* Pagination
* Mutations
* Loading states
* Error states

Do not duplicate server state unnecessarily inside Zustand/Redux.

Use Zustand/Redux primarily for client/application state when appropriate.

---

# 10. Hooks

Global reusable hooks belong in:

```text
src/hooks/
```

Examples:

```text
useDebounce.ts
useKeyboard.ts
useAppState.ts
useNetworkStatus.ts
```

Feature-specific hooks belong inside the feature:

```text
features/auth/hooks/useAuth.ts
```

---

# 11. Utilities

Global pure utility functions belong in:

```text
src/utils/
```

Examples:

```text
utils/
├── validation.ts
├── formatter.ts
├── date.ts
└── helpers.ts
```

Do not put business logic into generic utility files.

Avoid creating a massive:

```text
utils.ts
```

file.

Prefer focused utility modules.

---

# 12. Constants

Application-wide constants belong in:

```text
src/constants/
```

Examples:

```text
constants/
├── colors.ts
├── dimensions.ts
├── strings.ts
└── config.ts
```

Feature-specific constants should remain inside the feature.

---

# 13. Theme

All design-system related values should be centralized.

```text
theme/
├── colors.ts
├── typography.ts
├── spacing.ts
└── index.ts
```

Avoid hardcoding colors throughout components.

BAD:

```tsx
color: '#FF0000'
```

GOOD:

```tsx
color: colors.error
```

Avoid hardcoded spacing and typography when a theme value already exists.

---

# 14. Localization

All user-facing strings MUST support localization.

Use:

```text
src/localization/
├── en.json
├── gu.json
└── index.ts
```

Do not hardcode user-facing text inside components if localization is configured.

BAD:

```tsx
<Text>Login</Text>
```

GOOD:

```tsx
<Text>{t('auth.login')}</Text>
```

When adding a new string:

1. Add it to the appropriate localization file.
2. Use the localization key in the UI.
3. Keep translation keys organized by feature.

Example:

```json
{
  "auth": {
    "login": "Login",
    "logout": "Logout"
  }
}
```

---

# 15. Assets

Keep assets organized:

```text
assets/
├── images/
├── icons/
├── fonts/
└── animations/
```

Do not place assets randomly throughout `src`.

If an asset is strictly feature-specific and the project convention allows it, it may remain inside the feature.

Otherwise use the centralized assets folder.

---

# 16. TypeScript Rules

Use TypeScript for all new application code.

Avoid:

```ts
any
```

unless there is a genuine technical reason.

Prefer explicit types/interfaces.

Example:

```ts
interface User {
  id: string;
  name: string;
  email: string;
}
```

Do not duplicate the same type in multiple files.

Move shared types to:

```text
src/types/
```

Feature-specific types belong to:

```text
features/<feature>/types/
```

---

# 17. Component Rules

Components should follow Single Responsibility Principle.

A component should not simultaneously handle:

* API calls
* Complex business logic
* Navigation
* UI rendering
* State management

Prefer:

```text
Screen
  ↓
Hook
  ↓
API / Store
```

Example:

```tsx
const LoginScreen = () => {
  const { login, loading } = useAuth();

  return (
    <LoginForm
      onSubmit={login}
      loading={loading}
    />
  );
};
```

Keep UI components as reusable and presentational as reasonably possible.

---

# 18. Screen Rules

Screens belong inside:

```text
features/<feature>/screens/
```

Example:

```text
features/profile/screens/ProfileScreen.tsx
```

Screens can coordinate:

* Hooks
* Feature components
* Navigation
* Feature state
* API/query state

But screens should not become huge files.

If a screen becomes difficult to maintain, extract components/hooks.

---

# 19. Naming Conventions

Use:

### Components

```text
PascalCase.tsx
```

Example:

```text
LoginForm.tsx
ProfileCard.tsx
CustomButton.tsx
```

### Hooks

```text
useSomething.ts
```

Example:

```text
useAuth.ts
useDebounce.ts
```

### Utilities

```text
camelCase.ts
```

Example:

```text
formatDate.ts
validateEmail.ts
```

### Types

```text
feature.types.ts
```

Example:

```text
auth.types.ts
user.types.ts
```

### Constants

```text
camelCase or descriptive naming
```

---

# 20. Styling

Prefer separate style files for reusable/complex components.

Example:

```text
Button/
├── Button.tsx
├── Button.styles.ts
└── Button.types.ts
```

Avoid massive inline styles.

Use the application's existing styling solution.

Do not introduce a new styling library unless explicitly requested.

---

# 21. Environment Configuration

Support:

```text
dev
stage
prod
```

Example:

```text
env/
├── .env.dev
├── .env.stage
└── .env.prod
```

Environment-specific values MUST NOT be hardcoded in source files.

BAD:

```ts
const API_URL = 'https://production-api.com';
```

GOOD:

```ts
const API_URL = Config.API_URL;
```

Never commit secrets, API keys, private tokens, passwords, certificates, or credentials.

---

# 22. Navigation Rules

Navigation types MUST be strongly typed.

Avoid:

```ts
navigation.navigate('SomeRandomScreen' as any);
```

Do not use `any` to bypass navigation type errors.

Keep navigation configuration inside:

```text
src/app/navigation/
```

Feature screens should not create independent navigation containers.

---

# 23. Error Handling

Handle errors consistently.

Do not silently swallow errors.

BAD:

```ts
try {
  await apiCall();
} catch {}
```

GOOD:

```ts
try {
  await apiCall();
} catch (error) {
  logger.error(error);
  // handle user-facing state
}
```

Use the project's existing logging/error-handling system.

Do not introduce console logs as permanent production debugging.

---

# 24. Loading / Empty / Error States

API-driven screens should properly handle:

```text
Loading
Success
Empty
Error
```

Do not assume API data is always available.

Avoid code such as:

```ts
data.items.map(...)
```

unless the data contract guarantees it.

---

# 25. Performance

React Native performance must be considered when writing code.

Prefer:

* FlatList for large lists
* Memoization where it provides actual benefit
* Stable callbacks where needed
* Avoiding unnecessary renders
* Pagination for large datasets
* Image optimization
* Proper list keys

Do not blindly use `useMemo`, `useCallback`, or `React.memo` everywhere.

Optimize based on actual rendering/data-flow needs.

---

# 26. Security

Never commit:

```text
API keys
Passwords
Access tokens
Private certificates
Keystores
Secrets
```

Do not log sensitive information.

Avoid exposing authentication tokens in logs or error messages.

---

# 27. Testing

New business-critical functionality SHOULD include tests.

Recommended structure:

```text
tests/
├── unit/
├── integration/
└── e2e/
```

Feature-specific tests may also live alongside the feature depending on the project's existing convention.

Do not change the existing testing framework without explicit approval.

---

# 28. Code Reuse

Before creating a new component/function:

1. Search the project for an existing implementation.
2. Check whether it can be reused.
3. Extend/refactor the existing implementation if appropriate.
4. Only create a new implementation when necessary.

Avoid duplicate components and duplicate API logic.

---

# 29. Dependencies

Before adding a new npm package:

1. Check whether an existing dependency already solves the problem.
2. Check the project's React Native version compatibility.
3. Check iOS and Android compatibility.
4. Consider bundle size and maintenance.
5. Avoid unnecessary dependencies.

Do not install packages automatically unless required and appropriate.

---

# 30. File Creation Rules

Before creating a new file:

1. Identify the feature.
2. Determine whether the code is feature-specific or shared.
3. Check whether an existing file can be reused.
4. Place the file in the correct folder.
5. Follow naming conventions.

Never create random folders such as:

```text
helpers/
misc/
common2/
temp/
new/
old/
```

without a clear architectural reason.

---

# 31. Modification Rules

Before modifying an existing file:

1. Read the file.
2. Understand its purpose.
3. Check its imports/usages.
4. Check related components/hooks/services.
5. Make the smallest safe change.
6. Preserve existing behavior unless the task requires changing it.

Do not rewrite large portions of the project unnecessarily.

---

# 32. Refactoring Rules

When refactoring:

* Preserve existing functionality.
* Avoid unrelated changes.
* Do not change public APIs unnecessarily.
* Do not rename files without a reason.
* Do not change architecture without approval.
* Keep the diff focused.
* Run appropriate tests/type checks after changes.

---

# 33. Import Rules

Prefer clean and consistent imports.

If path aliases are configured, use them.

Example:

```ts
import { Button } from '@/components/common/Button';
```

instead of unnecessarily deep relative paths:

```ts
import { Button } from '../../../../components/common/Button';
```

Do not introduce path aliases if the project does not already use them unless explicitly requested.

---

# 34. Barrel Files

Use `index.ts` files where they improve imports and maintainability.

Example:

```text
components/common/Button/
├── Button.tsx
├── Button.styles.ts
└── index.ts
```

Then:

```ts
import { Button } from '@/components/common/Button';
```

Avoid creating one giant global barrel file exporting the entire application.

---

# 35. API Types

If the project uses Swagger/OpenAPI generated types:

* Prefer generated API types.
* Do not manually duplicate generated API models.
* Regenerate types when the API contract changes.
* Keep API-specific types separate from UI-specific types.

---

# 36. Figma / Design Implementation

When implementing UI from Figma:

1. Follow the existing design system.
2. Reuse theme values.
3. Reuse existing components.
4. Avoid creating duplicate components.
5. Keep spacing, typography, colors, and assets consistent.
6. Do not hardcode values when an existing design token exists.

---

# 37. Codex Workflow

For every task, follow this workflow:

## Step 1 — Understand

First inspect:

* package.json
* src structure
* existing architecture
* navigation
* state management
* API layer
* theme
* localization
* environment configuration

## Step 2 — Search

Search for:

* Existing components
* Existing hooks
* Existing API methods
* Existing types
* Existing utilities
* Existing patterns

## Step 3 — Plan

Determine:

* Which feature is affected
* Which files need modification
* Which new files are required
* Whether existing code can be reused

## Step 4 — Implement

Make the smallest clean implementation that follows this architecture.

## Step 5 — Validate

Run appropriate:

```text
TypeScript
ESLint
Unit tests
Relevant build/checks
```

depending on the task.

## Step 6 — Report

Clearly summarize:

* What changed
* Files added
* Files modified
* Tests/checks performed
* Any remaining issues

---

# 38. Important Rules

The following rules have the highest priority:

1. Do not introduce a new architecture without approval.
2. Do not create duplicate functionality.
3. Reuse existing components and services whenever possible.
4. Keep feature-specific code inside its feature.
5. Keep shared code truly reusable.
6. Keep business logic out of presentational components.
7. Keep API communication centralized.
8. Do not hardcode environment-specific configuration.
9. Do not use `any` to bypass TypeScript errors.
10. Do not add unnecessary dependencies.
11. Do not modify unrelated files.
12. Do not remove existing functionality unless explicitly requested.
13. Do not expose secrets or sensitive information.
14. Follow the existing project conventions when they conflict with a generic recommendation.
15. When uncertain, inspect the existing codebase before making architectural decisions.

---

# 39. Final Principle

Write code as if another senior developer will maintain this project for the next several years.

Prioritize:

**Consistency > Cleverness**

**Reusability > Duplication**

**Maintainability > Short code**

**Type Safety > `any`**

**Simple Architecture > Unnecessary Abstraction**

**Existing Project Patterns > Personal Preference**

---

# 40. One Screen Per File

Every React Native screen MUST live in its own `*Screen.tsx` file. A file may not
export or define multiple route-level screens. Place screens under the owning
feature, for example `src/features/auth/screens/SignInScreen.tsx` and
`src/features/auth/screens/CreateAccountScreen.tsx`.

Shared fields, cards, headers, styles, hooks, schemas, and helpers MUST be moved
to appropriately named feature or shared files. Do not create aggregator files
such as `AuthScreens.tsx` or `AppScreens.tsx` that contain screen implementations.
An `index.ts` barrel may re-export screens, but it must contain no screen JSX.

# 41. Generated Source Formatting

All generated and AI-modified TypeScript, TSX, JavaScript, JSON, YAML, and native
configuration files MUST use the project's formatter and established indentation.
Do not emit minified or single-line component bodies, provider trees, navigation
trees, object literals, or JSX when normal multi-line formatting is expected.

Before reporting generation complete:

1. Run Prettier (or the project formatter) over every created or modified source file.
2. Run the formatter check, TypeScript check, and relevant tests when configured.
3. Inspect the changed-file list for one-line/minified output and formatting drift.
4. Treat formatter failure as a generation failure; never report success with unformatted source.
