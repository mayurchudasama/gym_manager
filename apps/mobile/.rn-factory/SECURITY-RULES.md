# Security Rules

- Store access/refresh tokens and credentials only in approved secure storage. Never store them in AsyncStorage, route params, logs, analytics, crash metadata, or source.
- Centralize authorization and refresh-token handling, serialize refresh attempts, retry a request at most once, and clear the session safely on terminal failure.
- Treat bundled environment variables as public configuration, not secrets.
- Validate and allowlist deep links, external URLs, file types, redirects, WebView origins/messages, and navigation parameters.
- Redact PII, tokens, passwords, OTPs, cookies, authorization headers, and sensitive request/response bodies from logs.
- Request native permissions only when needed, after a clear localized explanation, and handle denied/restricted states without loops.
- Clear user-scoped caches, stores, files, clipboard data where applicable, and navigation history on logout/account deletion.
- Apply TLS/certificate-pinning policy when configured and never bypass certificate validation.
- Do not rely on client feature flags or hidden UI for authorization. Server authorization remains authoritative.
- Add tests for secure persistence, redaction, session expiry, malicious links, permission denial, and logout cleanup.

