# Testing Rules

- Test behavior and public semantics, not implementation details.
- Every mapped screen requires meaningful component coverage for its designed success state and configured loading, empty, error, offline, and refresh states.
- Forms require valid, invalid, cross-field, backend-field-error, duplicate-submit, and keyboard-flow tests.
- API services/hooks require MSW success, normalized error, cancellation, authentication, invalidation, and pagination tests as applicable.
- Navigation tests cover initial routing, auth protection, parameters, item taps, back/reset behavior, tabs/drawer, deep links, and duplicate-navigation protection.
- Test accessibility labels/roles/states and critical responsive branches, themes, safe areas, and localization fallbacks.
- Keep tests deterministic: no real network, wall-clock dependence, arbitrary sleeps, shared mutable fixtures, or snapshot-only acceptance.
- Critical user journeys require Maestro E2E coverage on Android and iOS.
- Typecheck, formatter, lint, unit/component tests, and configured coverage thresholds must pass before completion.
- Business workflows must be testable without rendering a route screen. Test pure validation/domain rules, feature services, custom query/mutation hooks or use-cases, and session/cache effects independently.
- Screen tests verify rendering and delegation: user intent calls the typed hook action, pending/error/success view-model states render correctly, and successful results produce the approved navigation. Do not make component tests prove transport or token-storage internals.
- Mock boundaries, not implementation details: mock the feature hook/use-case in screen tests, the central API transport in service tests, and secure-storage adapters in session tests.
- Add architecture regression coverage for critical flows proving route screens contain no direct network, TanStack Query, schema, token, or persistent-storage implementation.
