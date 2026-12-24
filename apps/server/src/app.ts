import fs from 'node:fs';
import type {IncomingMessage, ServerResponse} from 'node:http';
import path from 'node:path';

import {config} from './config.ts';
import type {Db} from './db.ts';
import type {GymAccess} from './gymAccess.ts';
import {HttpError, readJson, Router, sendJson} from './http.ts';
import {registerAdminRoutes} from './routes/admin.ts';
import {registerAppRoutes} from './routes/app.ts';

const CONTENT_TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
};

const SECURITY_HEADERS = {
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'no-referrer',
  'Content-Security-Policy': "default-src 'self'; img-src 'self' data:; object-src 'none'; base-uri 'none'; frame-ancestors 'none'",
};

/** Serves the CMS files; unknown paths get index.html (the CMS routes with #hash). */
function serveCms(cmsDir: string, urlPath: string, res: ServerResponse): void {
  const root = path.resolve(cmsDir);
  let file = path.resolve(root, `.${decodeURIComponent(urlPath)}`);
  if (!file.startsWith(root + path.sep) && file !== root) {
    sendJson(res, 404, {error: 'notFound'});
    return;
  }
  if (!fs.existsSync(file) || fs.statSync(file).isDirectory()) file = path.join(root, 'index.html');
  res.writeHead(200, {'Content-Type': CONTENT_TYPES[path.extname(file)] ?? 'application/octet-stream', 'Cache-Control': 'no-cache'});
  fs.createReadStream(file).pipe(res);
}

export function createApp(db: Db, gyms: GymAccess, options: {cmsDir?: string} = {}) {
  const router = new Router();
  registerAdminRoutes(router, db, gyms);
  registerAppRoutes(router, db, gyms);
  router.add('GET', '/api/health', () => ({ok: true}));

  return async (req: IncomingMessage, res: ServerResponse): Promise<void> => {
    for (const [name, value] of Object.entries(SECURITY_HEADERS)) res.setHeader(name, value);
    const url = new URL(req.url ?? '/', 'http://localhost');
    const method = req.method ?? 'GET';
    try {
      if (!url.pathname.startsWith('/api/')) {
        if (method !== 'GET' && method !== 'HEAD') throw new HttpError(405, 'methodNotAllowed', 'Method not allowed.');
        serveCms(options.cmsDir ?? config.cmsDir, url.pathname, res);
        return;
      }
      const found = router.match(method, url.pathname);
      if (found === null) throw new HttpError(404, 'notFound', 'Not found.');
      if (found === 'methodNotAllowed') throw new HttpError(405, 'methodNotAllowed', 'Method not allowed.');
      const body = method === 'GET' ? undefined : await readJson(req, config.maxBodyBytes);
      const ip = req.socket.remoteAddress ?? 'unknown';
      const result = await found.handler({req, res, url, params: found.params, body, ip});
      if (!res.headersSent) sendJson(res, 200, result);
    } catch (error) {
      if (res.headersSent) return;
      if (error instanceof HttpError) {
        sendJson(res, error.status, {error: error.code, message: error.message, fields: error.fields});
      } else {
        console.error(error);
        sendJson(res, 500, {error: 'serverError', message: 'Something went wrong on the server.'});
      }
    }
  };
}
