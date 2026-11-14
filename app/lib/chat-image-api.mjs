import { IMAGE_LIMITS } from './chat-image-png.mjs';
const MAX_BODY = 4 * Math.ceil(IMAGE_LIMITS.bytes / 3) + 32768;
const reply = (res, status, body) => {
  res.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' });
  res.end(JSON.stringify(body));
};
const publicErrors = new Set(['bad-request-id','bad-destination','destination-unavailable','destination-changed','image-integration-unavailable',
  'request-scope-mismatch','request-conflict','image-input-unsupported','unsupported-image-type','unsupported-image-encoding','invalid-image',
  'image-too-large','image-dimensions','invalid-comment','comment-too-large','workspace-unavailable','invalid-storage-scope','image-expired']);
export function createChatImageApi({ token, service }) {
  return async (req, res) => {
    const url = new URL(req.url || '/', 'http://127.0.0.1');
    if (!['/api/chat-image', '/api/chat-image/capability', '/api/chat-image/content', '/api/chat-image/history'].includes(url.pathname)) return false;
    const host = String(req.headers?.host || '');
    if (!token || req.headers?.['x-loops-token'] !== token || !/^(?:127\.0\.0\.1|localhost):\d+$/.test(host) ||
      (req.headers.origin && req.headers.origin !== 'http://' + host) || (req.method === 'POST' && req.headers.origin !== 'http://' + host)) {
      reply(res, 403, { ok: false, error: 'forbidden' }); return true;
    }
    try {
      if (req.method === 'GET') {
        const destination = JSON.parse(url.searchParams.get('destination') || '{}');
        if (url.pathname.endsWith('/capability')) reply(res, 200, await service.capability(destination));
        else if (url.pathname.endsWith('/history')) reply(res, 200, { ok: true, receipts: await service.list(destination) });
        else if (url.pathname.endsWith('/content')) {
          const bytes = await service.content(destination, url.searchParams.get('id'));
          res.writeHead(200, { 'content-type': 'image/png', 'content-length': bytes.length, 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' }); res.end(bytes);
        } else { const result = await service.get(destination, url.searchParams.get('id')); reply(res, result.status, result.body); }
      } else if (req.method === 'POST' && url.pathname === '/api/chat-image') {
        if (!/^application\/json(?:\s*;|$)/i.test(req.headers['content-type'] || '')) { reply(res, 415, { ok: false, error: 'json-required' }); return true; }
        if (Number(req.headers['content-length']) > MAX_BODY) { req.resume(); reply(res, 413, { ok: false, error: 'image-too-large' }); return true; }
        const chunks = []; let length = 0, oversized = false;
        for await (const chunk of req) {
          length += chunk.length;
          if (length > MAX_BODY) { oversized = true; chunks.length = 0; }
          else if (!oversized) chunks.push(chunk);
        }
        if (oversized) { reply(res, 413, { ok: false, error: 'image-too-large' }); return true; }
        const body = JSON.parse(Buffer.concat(chunks).toString('utf8'));
        const result = await service.send(body); reply(res, result.status, result.body);
      } else reply(res, 405, { ok: false, error: 'method-not-allowed' });
    } catch (error) {
      if (!res.headersSent) reply(res, error instanceof SyntaxError ? 400 : publicErrors.has(error.code) ? error.status || 400 : 500,
        { ok: false, error: error instanceof SyntaxError ? 'bad-json' : publicErrors.has(error.code) ? error.code : 'image-request-failed' });
      else res.end();
    }
    return true;
  };
}
