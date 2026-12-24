# React Native Performance Rules

## Purpose

Apply this contract to every generated and incrementally updated Android and
iOS application. Preserve design fidelity, accessibility, correctness, and
maintainability while optimizing. Never trade correct behavior for an assumed
performance improvement.

## 1. Measure before optimizing

- Profile representative release builds; development-mode timings are not an acceptance measurement.
- Measure startup, JS/UI frame rate, slow renders, list scrolling, memory, network behavior, bundle size, and total packaged assets.
- Use React Native DevTools/React Profiler, Android Studio Profiler, and Xcode Instruments where applicable.
- Record device, OS, build configuration, scenario, observed value, budget, and justified exceptions in `.rn-factory/performance-report.json`.
- Do not add memoization or replace architecture based only on intuition.

## 2. Rendering and state ownership

- Keep state close to its actual consumer; do not put ephemeral screen state in a global store.
- Do not copy TanStack Query results into Zustand/Redux or duplicate derived values in state.
- Split broad contexts by responsibility and keep provider values stable.
- Use `React.memo` only for reusable/row components with stable props and a demonstrated or structurally clear rerender benefit.
- Use `useMemo` only for expensive derivation or required referential stability, and `useCallback` only when stability materially prevents work.
- Never add `memo`, `useMemo`, or `useCallback` mechanically to every component.
- Avoid recreating large objects, arrays, styles, formatters, sorting, or filtering during every render.

## 3. Lists and repeated content

- Never render an unbounded or API-backed collection with `ScrollView` and `.map()`.
- Use `FlatList`/`SectionList` for normal virtualized collections. Use FlashList only when compatibility and measured scale justify the dependency.
- Provide a stable domain `keyExtractor`; never use the array index for mutable, filtered, paginated, or reorderable items.
- Extract non-trivial rows into typed components and stabilize `renderItem` only when it reduces actual rerenders.
- Tune initial rendering, batching, windowing, and clipping from measured row complexity and target devices—not copied defaults.
- Use `getItemLayout` only when row dimensions are genuinely fixed.
- Implement pagination with duplicate-request protection, stable keys, an end condition, loading, retry, refresh, and deduplication.
- Do not nest same-direction virtualized lists inside a plain `ScrollView`.

## 4. Images and assets

- Decode and render images near their displayed pixel dimensions; do not ship a multi-megapixel source for a small avatar or icon.
- Preserve aspect ratio, provide explicit dimensions/aspect ratio, and select the correct resize mode.
- Prefer WebP/AVIF where supported; preserve PNG for transparency or lossless brand requirements.
- Generate correct density variants and never upscale a low-quality source to manufacture them.
- Cache remote images with an approved bounded policy and authenticated-URL privacy handling.
- Use thumbnails in lists and defer full-resolution downloads until requested.
- Never embed large base64 images in TypeScript/JSON or render uploaded screen references at runtime.
- Lazy-load non-critical images and enforce the configured total asset budget.

## 5. API and server-state performance

- TanStack Query owns remote caching, request state, retries, cancellation, refetching, pagination, and invalidation.
- Use stable query-key factories containing every response-affecting parameter.
- Select justified stale time, garbage-collection time, retry, and refetch policies per data type; do not refetch every query on every focus by default.
- Cancel obsolete requests, debounce user-driven search, and prevent duplicate submits and pagination calls.
- Avoid request waterfalls and broad invalidation when targeted invalidation is possible.
- Keep expensive response transformation out of render and share it through a service/hook or memoized query selector.

## 6. Navigation and screen lifetime

- Lazy-load genuinely heavy routes/features when supported without weakening typed navigation or perceived transitions.
- Do not perform expensive initialization in render.
- Run focus-dependent work only while active; remove listeners, timers, observers, animations, and requests on blur/unmount.
- Pass IDs or small typed values through navigation, never large responses, images, stores, callbacks, credentials, or non-serializable objects.
- Preserve useful cached data instead of remounting/refetching solely to rebuild identical UI.

## 7. Startup

- Hermes must be enabled and verified for supported Android and iOS builds.
- Initialize only session restoration, navigation prerequisites, and critical configuration before the first interactive screen.
- Defer analytics, optional SDKs, notifications, prefetching, and heavy feature initialization until required.
- Do not block splash dismissal on unrelated APIs. Required startup work needs bounded loading, timeout, offline, and recovery behavior.
- Avoid imports that eagerly load unrelated heavy modules or entire utility/icon libraries.
- Track cold-start-to-interactive time against the configured startup budget.

## 8. Animations and gestures

- Prefer `transform` and `opacity` over animating width, height, top, or left.
- Use Reanimated/native/UI-thread execution for complex gestures and animations when justified.
- Never run network, storage, or business logic in animation worklets.
- Keep JS work off gesture/scroll hot paths and respect reduced-motion preferences.
- Stop animations and remove event subscriptions when no longer visible.

## 9. JavaScript, native, and logging

- Avoid large synchronous loops and repeated JSON parsing, sorting, date formatting, or transformation during interaction.
- Reuse locale-aware formatter instances where safe and useful.
- Remove or compile out noisy development logging in production; production logging must be sampled, redacted, and batched.
- Do not add overlapping libraries. Review dependency size, native compatibility, maintenance, and startup cost.
- Enable safe Android release minification/resource shrinking and iOS release optimization/dead-code stripping.
- Upload source maps outside the shipped bundle.

## 10. Required generated safeguards

- Generate startup measurement and memory-warning monitoring.
- Generate Android/iOS production bundle commands and a CI budget gate.
- Enforce configured Android bundle, iOS bundle, gzip bundle, total asset, startup, and slow-render budgets.
- Fail the budget command when required bundles are absent or a configured limit is exceeded.
- Keep performance artifacts out of source control and upload reports from CI.

## 11. Testing and completion criteria

- Test query deduplication/cancellation, pagination end conditions, targeted invalidation, stable list keys, and cleanup where applicable.
- Verify critical large lists on representative low/mid-range Android hardware and iOS using a release-like build and realistic data.
- Verify image memory, startup, repeated navigation, background/foreground, and long-session cleanup for critical flows.
- Run typecheck, tests, production bundle generation, and the configured performance budget command before performance acceptance.
- Do not claim FPS, memory, or startup results unless measured.
- Document justified exceptions with evidence, owner, and follow-up; never silently weaken a budget.

## Prohibited patterns

- API-backed `ScrollView` + `.map()` lists.
- Index keys for mutable/reorderable collections.
- Direct API effects in screen-level `useEffect` when a query hook owns the operation.
- Query data duplicated into global or local state.
- Mechanical memoization of every value and callback.
- Unbounded timers, listeners, subscriptions, animations, or background tasks.
- Full-resolution images used as thumbnails or large base64 source assets.
- Broad cache invalidation and repeated focus refetches without evidence.
- Heavy synchronous startup work unrelated to the first interactive screen.
- Performance claims based only on development builds or visual inspection.
