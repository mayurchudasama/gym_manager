# State Management Rules

- TanStack Query owns server state, caching, request status, pagination, and invalidation.
- The selected Zustand or Redux option owns only shared client state that must outlive a component tree.
- React Hook Form owns form state. Local UI state stays local when it has no cross-screen consumer.
- Never copy query results into a global store. Derive values with selectors or memoized computations.
- Keep stores feature-scoped, typed, small, and independent of React Navigation objects.
- Persist only explicitly approved non-sensitive values. Tokens and credentials belong in secure storage.
- Use narrow selectors to avoid unrelated rerenders; Redux selectors must be memoized when derived.
- Define deterministic reset actions and clear user-scoped state, query cache, and persisted state on logout/account change.
- Test initial state, transitions, selectors, persistence migration, hydration, and reset behavior.
- Feature hooks/use-cases coordinate server, form, session, navigation-result, and shared client-state boundaries. Screens consume a typed view model and typed actions instead of manually synchronizing those systems.
- Do not mirror hook/service workflow state into several screen-level `useState` values. Derive presentation state from the owning form, query/mutation, or feature store and expose only what the UI needs.
- Persistent and secure-storage access belongs behind typed adapters/services, never directly in a route screen or presentational component.
