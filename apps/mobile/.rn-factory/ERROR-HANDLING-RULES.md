# Error Handling Rules

- Normalize unknown, network, timeout, cancellation, HTTP, validation, authentication, and server errors into one typed application error model.
- Screens consume normalized errors through hooks/services and never parse raw Axios errors.
- Show localized, actionable messages. Never render stack traces, raw server payloads, or translation keys to users.
- Map backend field errors below their exact form controls and focus the first invalid field.
- Provide loading, empty, offline, error, retry, and stale-data states where the screen contract requires them.
- Retry only idempotent/safe requests by default, use bounded backoff, and never retry explicit authentication/validation failures.
- Add an application error boundary and feature-level recovery boundaries where one failure should not crash the entire app.
- Log diagnostic context with PII/secrets redacted; preserve the original cause for telemetry without exposing it in UI.
- Test normalized error categories, field mapping, retry limits, offline recovery, error boundaries, and user messages.

