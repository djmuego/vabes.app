/** Loopback Host/Origin headers for monitor route unit tests (AUD-05). */

export function loopbackHeaders(port = 7090, extra = {}) {
  const host = `127.0.0.1:${port}`;
  return { host, origin: `http://${host}`, ...extra };
}

export function loopbackHeadersWithToken(token, port = 7090, extra = {}) {
  return loopbackHeaders(port, { 'x-loops-token': token, ...extra });
}