import crypto from 'node:crypto';

/** Short-lived JSON status cache with a strong ETag for GET /api/status; the JSON text is built once per refresh. */
export function createMonitorStatusCache({ compute, ttlMs = 1000 }) {
  let body = null;
  let json = null;
  let etag = null;
  let at = 0;

  function refresh() {
    body = compute();
    json = JSON.stringify(body);
    etag = '"' + crypto.createHash('sha256').update(json).digest('hex').slice(0, 32) + '"';
    at = Date.now();
    return body;
  }

  return {
    get({ force = false } = {}) {
      if (!force && body && Date.now() - at < ttlMs) return { body, json, etag, ageMs: Date.now() - at };
      refresh();
      return { body, json, etag, ageMs: 0 };
    },
    fresh() {
      return !!body && Date.now() - at < ttlMs;
    },
    peek() {
      return body;
    },
    invalidate() {
      body = null;
      json = null;
      etag = null;
      at = 0;
    },
  };
}
