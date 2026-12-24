# React Native API Architecture Rules

Follow these rules whenever creating, modifying, reviewing, or refactoring API-related code in this React Native project.

## Screen trigger and response-binding contract

Treat every `api.screenMappings[].operations[]` entry as authoritative.

* Support all configured `triggers`; one operation may run on screen load, refresh, pagination, submit, tap, background, or an explicit manual action.
* For `submit` and `tap`, execute the configured validation mode before starting the mutation. When validation fails, show accessible inline field errors and do not call the API, set mutation loading UI, or navigate.
* `selected-fields` validates only the named fields; `entire-form` validates the complete form; `none` must not introduce invented business validation.
* Bind list/grid data only from `responseBinding.dataPath`. Render only approved `responseBinding.fields`, using their requested formats and `keyField` as the stable item key.
* Generate loading, empty, error with retry, pull-to-refresh, cached/offline, and pagination-loading states for every bound collection.
* When pagination is enabled, use TanStack `useInfiniteQuery`, the configured page/cursor parameters and response paths, and prevent duplicate end-reached requests.
* Navigate on list item press only when `responseBinding.itemPress` is configured; route params must come from the approved item mapping and must never include secrets or full response objects.

## 1. Required API Architecture

Always follow this data flow:

```text
Screen / Component
    ↓
Custom Query or Mutation Hook
    ↓
Feature API Service
    ↓
Central Axios Client
    ↓
Backend API
```

Never call Axios, `fetch`, or backend endpoints directly inside screens or UI components.

The screen must also not instantiate `useQuery`, `useInfiniteQuery`, or
`useMutation` for a backend operation. Wrap each operation in a typed,
feature-scoped custom hook. A workflow hook may coordinate validation, a feature
mutation, secure-session updates, targeted cache changes, and a typed success
result; navigation remains a UI-side reaction to that typed result unless the
approved navigation contract defines a reusable navigation coordinator.

Do not create a single `login()` callback inside a screen that performs
validation, transport, token persistence, cache/store updates, and navigation.
Those responsibilities must remain independently testable.

## 2. Technology Stack

Use the following stack unless the existing project already uses an approved alternative:

* Axios for HTTP requests
* TanStack Query for server state, caching, refetching, mutations, retries, and loading states
* TypeScript for all API-related code
* React Native Keychain, Expo SecureStore, or another secure native storage for authentication tokens
* Zustand or Redux Toolkit only for client-side global state
* Zod for runtime response validation when API response validation is required

Do not store normal API response data in Redux or Zustand when TanStack Query can manage it.

## 3. Feature-Based Folder Structure

Organize API code by feature.

Use this structure as the default:

```text
src/
├── api/
│   ├── client.ts
│   ├── endpoints.ts
│   ├── api-error.ts
│   └── query-client.ts
│
├── config/
│   └── env.ts
│
├── storage/
│   ├── secure-storage.ts
│   └── storage-keys.ts
│
├── providers/
│   └── app-providers.tsx
│
├── store/
│   └── app.store.ts
│
└── features/
    └── feature-name/
        ├── api/
        │   ├── feature.service.ts
        │   ├── feature.types.ts
        │   ├── feature.keys.ts
        │   └── feature.schema.ts
        ├── hooks/
        │   ├── use-feature-query.ts
        │   └── use-feature-mutation.ts
        ├── components/
        └── screens/
```

Keep feature-specific API code inside its own feature folder.

Do not create one large global service file containing unrelated APIs.

## 4. Central Axios Client

Use one centralized Axios instance for the application.

The Axios client must include:

* Base URL from environment configuration
* Request timeout
* Default JSON headers
* Authentication token injection
* Centralized response handling
* Standardized API error conversion
* Refresh-token handling when authentication requires it

Do not create a new Axios instance inside individual services, hooks, screens, or components.

## 5. Environment Configuration

Never hardcode production, staging, or development API URLs inside API services or UI code.

Use environment configuration such as:

```text
Development API
Staging API
Production API
```

All base URLs, API keys, and environment-dependent settings must come from environment configuration.

Never commit secrets, private keys, service account files, passwords, or production credentials to source control.

## 6. Endpoint Management

Keep API paths in a centralized endpoint file or feature-specific endpoint configuration.

Preferred format:

```ts
export const API_ENDPOINTS = {
  auth: {
    login: '/auth/login',
    profile: '/auth/profile',
  },

  users: {
    list: '/users',
    details: (id: string) => `/users/${id}`,
  },
} as const;
```

Do not repeatedly hardcode endpoint strings across multiple files.

## 7. API Service Rules

A service must only handle communication with the backend.

A service may:

* Send GET, POST, PUT, PATCH, or DELETE requests
* Accept typed request parameters
* Return typed response data
* Map backend DTOs when required

A service must not:

* Show alerts
* Navigate between screens
* Update component state
* Contain UI logic
* Access React hooks
* Directly display backend error messages
* Store loading state
* Depend on screen components

Preferred service pattern:

```ts
export const userService = {
  async getUsers(params: GetUsersParams): Promise<User[]> {
    const response = await apiClient.get<User[]>(
      API_ENDPOINTS.users.list,
      {params},
    );

    return response.data;
  },
};
```

## 8. TanStack Query Rules

Use `useQuery` for read operations such as:

* Fetching lists
* Fetching details
* Fetching profile data
* Fetching application configuration
* Fetching dashboard data

Use `useMutation` for write operations such as:

* Login
* Create
* Update
* Delete
* Upload
* Submit
* Logout

Do not manually implement API loading, error, retry, and caching logic with `useEffect` when TanStack Query can manage it.

Avoid this pattern:

```ts
useEffect(() => {
  axios.get('/users').then(...);
}, []);
```

Use a custom query hook instead.

## 9. Query Key Rules

Every query must use a predictable query-key factory.

Example:

```ts
export const userKeys = {
  all: ['users'] as const,

  lists: () => [...userKeys.all, 'list'] as const,

  list: (params: UserListParams) =>
    [...userKeys.lists(), params] as const,

  details: () => [...userKeys.all, 'detail'] as const,

  detail: (id: string) =>
    [...userKeys.details(), id] as const,
};
```

Do not use inconsistent query keys such as random strings across different hooks.

Include all parameters that affect the response in the query key.

## 10. Custom Hook Rules

Screens must consume APIs through custom hooks.

Example:

```ts
export function useUsers(params: UserListParams) {
  return useQuery({
    queryKey: userKeys.list(params),
    queryFn: () => userService.getUsers(params),
  });
}
```

Custom hooks may handle:

* Query configuration
* Mutation configuration
* Query invalidation
* Optimistic updates
* Cache updates
* Feature-specific success behavior

Keep hooks focused and reusable.

Do not combine several unrelated API operations into one oversized hook.

## 11. Mutation Cache Management

After a successful mutation, update server state correctly using one of these approaches:

* `invalidateQueries`
* `setQueryData`
* Optimistic update
* Remove affected query data
* Refetch only the required queries

Do not refresh all application APIs after every mutation.

Invalidate only the query keys affected by the change.

## 12. Authentication Token Rules

Store access tokens and refresh tokens only in secure native storage.

Approved examples:

* `react-native-keychain`
* Expo SecureStore
* Native iOS Keychain
* Android Keystore-backed storage

Do not store authentication tokens in:

* Plain AsyncStorage
* Redux persisted state
* Source code
* Console logs
* Analytics events
* Crash-report metadata

The Axios request interceptor should attach the access token automatically.

Screens and individual API services must not manually add the authorization header.

## 13. Refresh Token Rules

When the access token expires:

1. Detect the unauthorized response.
2. Start only one refresh-token request.
3. Queue other failed requests while refresh is running.
4. Save the new tokens securely.
5. Retry queued requests with the new access token.
6. Clear authentication data if refresh fails.
7. Redirect the user to login through the central authentication flow.

Never allow multiple simultaneous refresh-token requests.

Never retry the refresh API recursively.

Mark retried requests to prevent infinite loops.

## 14. Error Handling Rules

Convert all Axios and network errors into one standardized application error format.

Recommended shape:

```ts
export interface AppError {
  message: string;
  statusCode?: number;
  code?: string;
  fieldErrors?: Record<string, string>;
  isNetworkError?: boolean;
}
```

Handle at least these cases:

* No internet connection
* Request timeout
* Unauthorized response
* Forbidden response
* Validation error
* Not-found response
* Server error
* Cancelled request
* Unknown error

Do not expose raw Axios error objects to UI components.

Do not show raw backend stack traces or sensitive server messages to users.

Use safe fallback messages.

## 15. Server State vs Client State

Use TanStack Query for server state:

* User profile
* Products
* Medications
* Orders
* Notifications
* Search results
* Dashboard information
* Paginated data
* API configuration

Use Zustand, Redux Toolkit, Context, or local component state for client state:

* Theme
* Temporary filters
* Selected tab
* Modal state
* Draft form data
* Onboarding progress
* Locally selected values
* Authentication session status

Do not duplicate the same server data in both TanStack Query and Redux or Zustand.

## 16. TypeScript Rules

All requests and responses must have explicit TypeScript types.

Create separate types when useful:

```ts
interface LoginRequest {}

interface LoginResponse {}

interface UserDto {}

interface User {}

interface PaginationMeta {}
```

Do not use `any` for API responses.

Use `unknown` when the data is not yet validated.

Prefer typed generics:

```ts
apiClient.get<UserResponse>(...)
```

Do not blindly cast untrusted API responses without validation.

## 17. Response Mapping

Do not allow inconsistent backend DTO formats to spread into the UI.

Map backend data inside the service or mapper layer when required.

Example:

```ts
function mapUserDto(dto: UserDto): User {
  return {
    id: dto.user_id,
    fullName: `${dto.first_name} ${dto.last_name}`,
  };
}
```

UI components should consume stable application models rather than backend-specific field names where practical.

## 18. Runtime Validation

Use Zod or an equivalent validation library when:

* The API is unreliable
* The backend response may change
* Critical financial, authentication, medical, or configuration data is returned
* External third-party APIs are used
* Runtime safety is required

Validation failures must produce a normalized application error.

## 19. Pagination

For standard pagination, include page, limit, search, filters, and sort values in the query key.

For infinite scrolling, use `useInfiniteQuery`.

Do not manually merge pages inside screen state unless there is a documented reason.

Prevent duplicate list items when pages are merged.

## 20. Request Cancellation

Support request cancellation for:

* Search APIs
* Rapid filter changes
* Screen changes
* Autocomplete
* Requests that may become obsolete

Use the signal provided by TanStack Query when supported:

```ts
queryFn: ({signal}) =>
  userService.getUsers(params, signal)
```

Pass the cancellation signal to Axios.

## 21. Search API Rules

For search fields:

* Debounce user input
* Do not send a request for every keystroke
* Cancel obsolete requests
* Include the search term in the query key
* Avoid requesting empty terms unless the API supports them
* Define minimum search length when appropriate

## 22. Retry Rules

Do not retry every failed request blindly.

Recommended behavior:

* Retry temporary network failures
* Retry server errors only when appropriate
* Do not retry validation errors
* Do not retry unauthorized requests outside the refresh-token flow
* Do not automatically retry destructive mutations
* Use limited retry counts

## 23. Offline Handling

When offline support is required:

* Detect network state
* Preserve useful cached data
* Clearly differentiate stale data from fresh data
* Queue write operations only when business rules allow it
* Prevent duplicate submissions after reconnection
* Define conflict-resolution behavior
* Persist query cache only when required

Do not assume that cached data is always valid offline.

## 24. File Upload Rules

For file uploads:

* Use `FormData`
* Keep upload APIs in feature services
* Validate file type and size before upload
* Support upload progress when required
* Handle cancellation
* Never manually set an invalid multipart boundary
* Avoid logging file paths, signed URLs, or sensitive metadata

## 25. Logging Rules

API logging may be enabled only in development.

Never log:

* Access tokens
* Refresh tokens
* Passwords
* OTP values
* Authorization headers
* Personal user data
* Medical data
* Payment information
* Complete request or response payloads containing sensitive data

Production logging must be sanitized.

## 26. UI Consumption Rules

Screens should handle only presentation-level states:

* Loading
* Empty
* Success
* Error
* Refreshing
* Pagination loading

Screens must not know:

* Base URL
* Authorization header logic
* Refresh-token implementation
* Axios interceptor details
* Backend transport details

Use reusable loading, empty-state, and error-state components where appropriate.

## 27. API Naming Conventions

Use clear and consistent names.

Examples:

```text
auth.service.ts
auth.types.ts
auth.keys.ts
use-login.ts
use-profile.ts
use-update-profile.ts
```

Preferred function names:

```text
getUsers
getUserById
createUser
updateUser
deleteUser
login
logout
refreshToken
```

Avoid vague names such as:

```text
callApi
getData
sendData
apiHandler
doRequest
```

## 28. Testing Rules

API architecture should be testable without rendering full screens.

Add tests for critical logic such as:

* Service response mapping
* Error normalization
* Refresh-token queue
* Authentication failure
* Query invalidation
* Pagination merging
* Runtime schema validation
* Retry rules

Mock the API client or use a network mocking tool.

Do not make real production API calls in automated tests.

## 29. Refactoring Existing Code

When existing screens contain direct API calls:

1. Move endpoint communication into a feature service.
2. Create request and response types.
3. Create query keys.
4. Create a custom query or mutation hook.
5. Replace manual loading and error state.
6. Add cache invalidation or cache updates.
7. Remove duplicate API logic.
8. Preserve the existing user-facing behavior.
9. Do not unnecessarily rewrite unrelated UI code.

Refactor incrementally and avoid breaking existing functionality.

## 30. Code Generation Rules

When generating new API functionality, create all required layers:

```text
Types
Endpoint
Service
Query keys
Query or mutation hook
Error handling
Screen usage example
```

Do not generate only a direct Axios request unless explicitly requested.

Before adding a new library, check whether the project already has an equivalent dependency.

Follow the project's existing formatting, naming, lint, and TypeScript conventions.

## 31. Expected Final Architecture

The final implementation should follow this structure:

```text
Screen
  → Custom Hook
    → TanStack Query
      → Feature Service
        → Axios Client
          → Interceptors
            → Backend API
```

The implementation must be:

* Typed
* Reusable
* Testable
* Secure
* Feature-based
* Cache-aware
* Easy to maintain
* Free from direct API calls inside UI components
