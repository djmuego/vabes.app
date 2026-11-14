/** Loopback request authorization (AUD-05). */

export const CORS_READ_ONLY_ORIGINS = new Set([
  'http://127.0.0.1:5173',
  'http://localhost:5173',
  'luna://app',
]);

const LOCAL_HOST_RE = /^(127\.0\.0\.1|localhost|\[::1\]):(\d+)$/;

export function hostAllowed(req, port) {
  const host = String(req?.headers?.host || '');
  const m = host.match(LOCAL_HOST_RE);
  if (!m) return false;
  return Number(m[2]) === Number(port);
}

export function localOriginAllowed(req, port, { allowReadOnlyCors = false } = {}) {
  const origin = req?.headers?.origin;
  if (!origin) return true;
  const host = String(req?.headers?.host || '');
  const expected = new Set([
    `http://${host}`,
    `http://127.0.0.1:${port}`,
    `http://localhost:${port}`,
    `http://[::1]:${port}`,
  ]);
  if (expected.has(origin)) return true;
  return allowReadOnlyCors && CORS_READ_ONLY_ORIGINS.has(origin);
}

/**
 * @param {import('http').IncomingMessage} req
 * @param {{ token?: string, port: number, requireToken?: boolean, allowReadOnlyCors?: boolean, strictFetchSite?: boolean }} opts
 */
export function authorizeLocalRequest(req, opts) {
  const port = Number(opts.port);
  if (!hostAllowed(req, port)) return { ok: false, code: 'host' };
  const token = opts.token;
  if (opts.requireToken && (!token || req.headers?.['x-loops-token'] !== token)) {
    return { ok: false, code: 'token' };
  }
  if (!localOriginAllowed(req, port, { allowReadOnlyCors: opts.allowReadOnlyCors === true })) {
    return { ok: false, code: 'origin' };
  }
  const site = req.headers?.['sec-fetch-site'];
  const method = String(req.method || 'GET').toUpperCase();
  const checkSite = opts.strictFetchSite === true || method !== 'GET';
  if (checkSite && site && site !== 'same-origin' && site !== 'none') {
    return { ok: false, code: 'sec-fetch-site' };
  }
  return { ok: true };
}

export function writeLocalForbidden(res) {
  if (!res.headersSent) {
    res.writeHead(403);
    res.end('forbidden');
  }
}

export function applyReadOnlyCors(req, res) {
  const o = req.headers?.origin;
  if (o && CORS_READ_ONLY_ORIGINS.has(o)) {
    res.setHeader('Access-Control-Allow-Origin', o);
    res.setHeader('Vary', 'Origin');
  }
}