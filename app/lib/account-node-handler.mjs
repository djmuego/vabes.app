import { toNodeHandler } from 'better-auth/node';
import { readFileSync } from 'node:fs';

const ASSETS = new Map([
  ['/account/', { file: new URL('../account/index.html', import.meta.url), type: 'text/html; charset=utf-8' }],
  ['/account/account.js', { file: new URL('../account/account.js', import.meta.url), type: 'text/javascript; charset=utf-8' }],
  ['/account/account.css', { file: new URL('../account/account.css', import.meta.url), type: 'text/css; charset=utf-8' }],
]);

export function createAccountNodeHandler({ auth, accountApi, baseURL }) {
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
