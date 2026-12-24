# TypeScript Rules

Mandatory for all generated application source and tests.

- Enable `strict`, `noUncheckedIndexedAccess`, `noImplicitOverride`, and `useUnknownInCatchVariables` where supported by the generated toolchain.
- Do not use explicit `any`, `as any`, `@ts-ignore`, or unsafe double casts. Narrow `unknown` with guards or schemas.
- Type navigation parameter lists, screen props, API inputs/outputs, forms, stores, component variants, environment values, and native-module boundaries.
- Prefer discriminated unions for loading/success/empty/error states and exhaustive `never` checks.
- Validate external runtime data at trust boundaries; generated OpenAPI types alone do not validate runtime payloads.
- Use `import type` for type-only imports and avoid non-null assertions unless an invariant is locally proven.
- Do not duplicate API/schema types manually when generated or inferred types already exist.
- Typecheck must pass without suppressions before completion.

