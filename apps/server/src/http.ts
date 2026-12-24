import type {IncomingMessage, ServerResponse} from 'node:http';

export class HttpError extends Error {
  status: number;
  code: string;
  fields?: Record<string, string>;
  constructor(status: number, code: string, message?: string, fields?: Record<string, string>) {
    super(message ?? code);
    this.status = status;
    this.code = code;
    this.fields = fields;
  }
}

export const badRequest = (code: string, message?: string, fields?: Record<string, string>) =>
  new HttpError(400, code, message, fields);
export const notFound = () => new HttpError(404, 'notFound', 'Not found.');

export type Context = {
  req: IncomingMessage;
  res: ServerResponse;
  url: URL;
  params: Record<string, string>;
  body: unknown;
  ip: string;
};
export type Handler = (ctx: Context) => unknown | Promise<unknown>;

type Route = {method: string; pattern: RegExp; keys: string[]; handler: Handler};

/** Minimal router: `/api/gyms/:id` style paths, handlers return the JSON to send. */
export class Router {
  private routes: Route[] = [];

  add(method: string, path: string, handler: Handler): this {
    const keys: string[] = [];
    const source = path.replace(/:(\w+)/g, (_, key: string) => {
      keys.push(key);
      return '([^/]+)';
    });
    this.routes.push({method, pattern: new RegExp(`^${source}$`), keys, handler});
    return this;
  }

  /** Returns the handler and path params, or null; `methodNotAllowed` when the path exists for another method. */
  match(method: string, path: string): {handler: Handler; params: Record<string, string>} | 'methodNotAllowed' | null {
    let pathExists = false;
    for (const route of this.routes) {
      const found = route.pattern.exec(path);
      if (!found) continue;
      pathExists = true;
      if (route.method !== method) continue;
      const params: Record<string, string> = {};
      route.keys.forEach((key, index) => (params[key] = decodeURIComponent(found[index + 1] ?? '')));
      return {handler: route.handler, params};
    }
    return pathExists ? 'methodNotAllowed' : null;
  }
}

export function readJson(req: IncomingMessage, limit: number): Promise<unknown> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    let size = 0;
    req.on('data', (chunk: Buffer) => {
      size += chunk.length;
      if (size > limit) {
        reject(new HttpError(413, 'tooLarge', 'Request is too large.'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      if (size === 0) return resolve(undefined);
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString('utf8')));
      } catch {
        reject(badRequest('invalidJson', 'Body is not valid JSON.'));
      }
    });
    req.on('error', reject);
  });
}

export function sendJson(res: ServerResponse, status: number, data: unknown): void {
  const body = JSON.stringify(data ?? {ok: true});
  res.writeHead(status, {'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store'});
  res.end(body);
}

export const bearerToken = (req: IncomingMessage): string | null => {
  const header = req.headers.authorization ?? '';
  return header.startsWith('Bearer ') ? header.slice(7).trim() || null : null;
};

// Body field helpers: they throw a 400 that names the field.
const fieldError = (field: string, code: string) => badRequest('invalidInput', 'Please check the form.', {[field]: code});

export function asObject(body: unknown): Record<string, unknown> {
  if (typeof body !== 'object' || body === null || Array.isArray(body)) throw badRequest('invalidInput', 'Expected a JSON object.');
  return body as Record<string, unknown>;
}

export function text(body: Record<string, unknown>, field: string, opts: {required?: boolean; max?: number; min?: number} = {}): string | null {
  const value = body[field];
  if (value === undefined || value === null || (typeof value === 'string' && value.trim() === '')) {
    if (opts.required) throw fieldError(field, 'required');
    return null;
  }
  if (typeof value !== 'string') throw fieldError(field, 'invalid');
  const trimmed = value.trim();
  if (opts.max !== undefined && trimmed.length > opts.max) throw fieldError(field, 'tooLong');
  if (opts.min !== undefined && trimmed.length < opts.min) throw fieldError(field, 'tooShort');
  return trimmed;
}

export const requiredText = (body: Record<string, unknown>, field: string, max = 120): string =>
  text(body, field, {required: true, max}) as string;

export function bool(body: Record<string, unknown>, field: string): boolean | undefined {
  const value = body[field];
  if (value === undefined) return undefined;
  if (typeof value !== 'boolean') throw fieldError(field, 'invalid');
  return value;
}

/** Passwords are not trimmed; 8–128 characters. */
export function password(body: Record<string, unknown>, field = 'password'): string {
  const value = body[field];
  if (typeof value !== 'string' || value.length === 0) throw fieldError(field, 'required');
  if (value.length < 8) throw fieldError(field, 'tooShort');
  if (value.length > 128) throw fieldError(field, 'tooLong');
  return value;
}

export function idParam(params: Record<string, string>, key = 'id'): number {
  const id = Number(params[key]);
  if (!Number.isSafeInteger(id) || id <= 0) throw notFound();
  return id;
}
