import { toNodeHandler } from 'better-auth/node';
import { readFileSync } from 'node:fs';

const PASSWORD_AUTH_ACTIONS = new Set([
  'sign-up/email', 'sign-in/email', 'change-password', 'request-password-reset', 'reset-password',
]);

export function isPasswordAuthPath(pathname) {
  if (!pathname.startsWith('/api/auth/')) return false;
  const action = pathname.slice('/api/auth/'.length).replace(/\/+$/, '');
  return PASSWORD_AUTH_ACTIONS.has(action);
}

const ASSETS = new Map([
  ['/account/', { file: new URL('../account/index.html', import.meta.url), type: 'text/html; charset=utf-8' }],
  ['/account/account.js', { file: new URL('../account/account.js', import.meta.url), type: 'text/javascript; charset=utf-8' }],
  ['/account/account.css', { file: new URL('../account/account.css', import.meta.url), type: 'text/css; charset=utf-8' }],
  ['/account/account-link-flow.mjs', { file: new URL('./account-link-flow.mjs', import.meta.url), type: 'text/javascript; charset=utf-8' }],
  ['/account/account-license-copy.mjs', { file: new URL('./account-license-copy.mjs', import.meta.url), type: 'text/javascript; charset=utf-8' }],
]);

export function createAccountNodeHandler({ auth, accountApi, baseURL, localPassword = false }) {
  const authHandler = toNodeHandler(auth);
  const origin = new URL(baseURL).origin;
  return async function handle(req, res) {
    const pathname = new URL(req.url || '/', origin).pathname;
    const asset = ASSETS.get(pathname === '/account' ? '/account/' : pathname);
    if (asset && req.method === 'GET') {
      res.writeHead(200, { 'content-type': asset.type, 'cache-control': 'no-store',
        'content-security-policy': "default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; base-uri 'none'; frame-ancestors 'self'",
        'x-content-type-options': 'nosniff' });
      res.end(readFileSync(asset.file));
      return true;
    }
    if (pathname.startsWith('/api/auth/')) {
      if (localPassword !== true && isPasswordAuthPath(pathname)) {
        res.writeHead(404, { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'no-store' });
        res.end('not-found');
        return true;
      }
      // Better Auth accepts only this server-owned address for per-client rate limits.
      req.headers['x-vabes-client-ip'] = req.socket.remoteAddress || '127.0.0.1';
      await authHandler(req, res);
      return true;
    }
    if (!pathname.startsWith('/api/account/')) return false;
    const headers = new Headers(req.headers);
    const method = req.method || 'GET';
    const request = new Request(new URL(req.url || '/', origin), {
      method, headers, ...(method === 'GET' || method === 'HEAD' ? {} : { body: req, duplex: 'half' }),
    });
    const response = await accountApi(request);
    res.statusCode = response.status;
    for (const [key, value] of response.headers) res.setHeader(key, value);
    res.end(Buffer.from(await response.arrayBuffer()));
    return true;
  };
}
