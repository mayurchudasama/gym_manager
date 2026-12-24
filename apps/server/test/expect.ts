import assert from 'node:assert/strict';

/**
 * A small jest-style `expect` on top of node:assert, for the gym data tests (moved here from the
 * app, which uses jest). Only the matchers those tests use.
 */
type Constructor = abstract new (...args: never[]) => unknown;

/** expect.any(Number), expect.objectContaining({…}) inside an expected value. */
class Asymmetric {
  constructor(
    readonly test: (value: unknown) => boolean,
    readonly label: string,
  ) {}
  toJSON() {
    return this.label;
  }
}

/** Plain data for comparing: no prototypes, no undefined properties (like jest's toEqual). */
function plain(value: unknown): unknown {
  if (value instanceof Map) return {map: [...value.entries()].map(plain)};
  if (Array.isArray(value)) return value.map(plain);
  if (value && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [key, item] of Object.entries(value)) if (item !== undefined) out[key] = plain(item);
    return out;
  }
  return value;
}

/** Deep equality like jest's toEqual: undefined properties ignored, asymmetric matchers allowed. */
function equals(actual: unknown, expected: unknown): boolean {
  if (expected instanceof Asymmetric) return expected.test(actual);
  if (Array.isArray(expected)) {
    return Array.isArray(actual) && actual.length === expected.length && expected.every((item, i) => equals(actual[i], item));
  }
  if (expected && typeof expected === 'object') {
    if (!actual || typeof actual !== 'object' || Array.isArray(actual)) return false;
    const keys = (value: object) => Object.keys(value).filter(key => (value as Record<string, unknown>)[key] !== undefined).sort();
    const [a, e] = [keys(actual), keys(expected)];
    return a.length === e.length && a.every((key, i) => key === e[i]) &&
      e.every(key => equals((actual as Record<string, unknown>)[key], (expected as Record<string, unknown>)[key]));
  }
  return Object.is(actual, expected);
}

function matches(actual: unknown, expected: unknown): boolean {
  if (expected instanceof Asymmetric) return expected.test(actual);
  if (Array.isArray(expected)) {
    return Array.isArray(actual) && actual.length === expected.length && expected.every((item, i) => matches(actual[i], item));
  }
  if (expected && typeof expected === 'object') {
    if (!actual || typeof actual !== 'object') return false;
    return Object.entries(expected).every(([key, item]) => matches((actual as Record<string, unknown>)[key], item));
  }
  return Object.is(actual, expected);
}

function matchers(actual: unknown, negate = false) {
  const check = (ok: boolean, message: string) => assert.ok(negate ? !ok : ok, `${negate ? 'not ' : ''}${message}`);
  return {
    toBe: (expected: unknown) =>
      negate ? assert.notStrictEqual(actual, expected) : assert.strictEqual(actual, expected),
    toEqual: (expected: unknown) =>
      check(equals(plain(actual), expected instanceof Map ? plain(expected) : expected), `expected ${JSON.stringify(plain(actual))} to equal ${JSON.stringify(expected)}`),
    toMatchObject: (expected: object) =>
      check(matches(actual, expected), `expected ${JSON.stringify(actual)} to match ${JSON.stringify(expected)}`),
    toBeNull: () => check(actual === null, `expected ${JSON.stringify(actual)} to be null`),
    toBeGreaterThan: (expected: number) => check(Number(actual) > expected, `expected ${String(actual)} > ${expected}`),
    toHaveLength: (expected: number) =>
      check((actual as {length?: number})?.length === expected, `expected length ${expected}, got ${(actual as {length?: number})?.length}`),
    toContain: (expected: unknown) =>
      check(
        typeof actual === 'string' ? actual.includes(String(expected)) : Array.isArray(actual) && actual.includes(expected),
        `expected ${JSON.stringify(actual)} to contain ${JSON.stringify(expected)}`,
      ),
  };
}

async function rejection(promise: unknown): Promise<unknown> {
  try {
    await promise;
  } catch (error) {
    return error;
  }
  assert.fail('expected the promise to reject');
}

export function expect(actual: unknown) {
  return expectValue(actual);
}
expect.any = (type: Constructor) =>
  new Asymmetric(
    value => (type === (Number as unknown) ? typeof value === 'number' : type === (String as unknown) ? typeof value === 'string' : value instanceof type),
    `Any<${type.name}>`,
  );
expect.objectContaining = (expected: object) => new Asymmetric(value => matches(value, expected), `ObjectContaining ${JSON.stringify(expected)}`);

function expectValue(actual: unknown) {
  return {
    ...matchers(actual),
    not: matchers(actual, true),
    resolves: {
      toBe: async (expected: unknown) => assert.strictEqual(await actual, expected),
    },
    rejects: {
      toThrow: async (expected?: string | RegExp | Constructor) => {
        const error = await rejection(actual);
        if (expected === undefined) return;
        if (typeof expected === 'function') assert.ok(error instanceof expected, `expected ${String(error)} to be a ${expected.name}`);
        else if (typeof expected === 'string') assert.ok(String((error as Error)?.message).includes(expected), String(error));
        else assert.match(String((error as Error)?.message), expected);
      },
      toBeInstanceOf: async (expected: Constructor) => {
        const error = await rejection(actual);
        assert.ok(error instanceof expected, `expected ${String(error)} to be a ${expected.name}`);
      },
      toMatchObject: async (expected: object) => {
        const error = await rejection(actual);
        assert.ok(matches(error, expected), `expected ${String(error)} to match ${JSON.stringify(expected)}`);
      },
    },
  };
}
