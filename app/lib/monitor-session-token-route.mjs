const LOCAL_HOST_RE = /^(127\.0\.0\.1|localhost|\[::1\]):(\d+)$/;

export function hostAllowed(req, port) {
  const host = String(req.headers?.host || '');
  const m = host.match(LOCAL_HOST_RE);
  if (!m) return false;
  return Number(m[2]) === Number(port);
}

export function sessionTokenRouteAllowed(req, port) {
  if (!hostAllowed(req, port)) return { ok: false, code: 'host' };
  const origin = req.headers.origin;
  if (origin) {
    const host = String(req.headers.host || '');
    const expected = new Set([`http://${host}`, `http://127.0.0.1:${port}`, `http://localhost:${port}`]);
    if (!expected.has(origin)) return { ok: false, code: 'origin' };
  }
  const site = req.headers['sec-fetch-site'];
  if (site && site !== 'same-origin') return { ok: false, code: 'sec-fetch-site' };
  return { ok: true };
}