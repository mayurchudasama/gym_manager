const SENSITIVE_KEYS = /authorization|token|password|secret|cookie|email|phone|address|card|cvv/i;
const BEARER = /Bearer\s+[A-Za-z0-9._~+/=-]+/gi;
export function redact(value: unknown, seen = new WeakSet<object>()): unknown {
  if (typeof value === 'string') return value.replace(BEARER, 'Bearer [REDACTED]').replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, '[REDACTED_EMAIL]');
  if (!value || typeof value !== 'object') return value;
  if (seen.has(value)) return '[CIRCULAR]'; seen.add(value);
  if (Array.isArray(value)) return value.map(item => redact(item, seen));
  return Object.fromEntries(Object.entries(value as Record<string, unknown>).map(([key, item]) => [key, SENSITIVE_KEYS.test(key) ? '[REDACTED]' : redact(item, seen)]));
}
