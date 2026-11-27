import crypto from 'node:crypto';
import fs from 'node:fs';

/** Composed dashboard HTML cached until index.html changes; strong ETag for GET /. */
export function createMonitorHtmlCache({ indexPath, build }) {
  let body = null;
  let etag = null;
  let indexMtime = null;

  function indexStamp() {
    try {
      return fs.statSync(indexPath).mtimeMs;
    } catch {
      return -1;
    }
  }

  function refresh() {
    const stamp = indexStamp();
    const raw = fs.readFileSync(indexPath, 'utf8');
    body = build(raw);
    etag = '"' + crypto.createHash('sha256').update(body).digest('hex').slice(0, 32) + '"';
    indexMtime = stamp;
    return { body, etag };
  }

  return {
    get({ force = false } = {}) {
      const stamp = indexStamp();
      if (!force && body != null && stamp === indexMtime) return { body, etag };
      return refresh();
    },
    invalidate() {
      body = null;
      etag = null;
      indexMtime = null;
    },
  };
}