import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { randomBytes, timingSafeEqual } from 'node:crypto';
import { pathToFileURL } from 'node:url';
import { createCpuEngine } from './engine.mjs';

/** Standalone pilot only. No imports from the live monitor or settings. */
export function createPilotHandler({ engine, token, getPort, servePage = false }) {
  return async (req, res) => {
    const origin = `http://127.0.0.1:${getPort()}`;
    const supplied = Buffer.from(String(req.headers['x-loops-token'] || ''));
    const secret = Buffer.from(token);
    res.setHeader('cache-control', 'no-store');
    res.setHeader('x-content-type-options', 'nosniff');
    res.setHeader('referrer-policy', 'no-referrer');
    res.setHeader('content-security-policy', "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; media-src 'self' blob:; connect-src 'self'; frame-ancestors 'none'");
    function error(status, code) {
      if (!res.destroyed && !res.writableEnded) { res.writeHead(status, { 'content-type': 'application/json' }); res.end(JSON.stringify({ error: code })); }
    }
    if (req.headers.host !== origin.slice(7)) return error(403, 'local-auth');
    if (req.method === 'GET' && ((servePage && ['/', '/client.mjs'].includes(req.url)) || req.url === '/voice-cpu-pilot/client.mjs')) {
      try {
        const filename = req.url === '/' ? 'index.html' : 'client.mjs';
        let content = await readFile(new URL(filename, import.meta.url), 'utf8');
        if (filename === 'index.html') content = content.replace('__PILOT_TOKEN__', token);
        res.writeHead(200, { 'content-type': filename.endsWith('.html') ? 'text/html; charset=utf-8' : 'text/javascript; charset=utf-8' });
        res.end(content);
      } catch { error(500, 'local-unavailable'); }
      return;
    }
    if (req.url !== '/api/tts' || req.method !== 'POST') return error(404, 'not-found');
    if (req.headers.origin !== origin || supplied.length !== secret.length || !timingSafeEqual(supplied, secret)) return error(403, 'local-auth');
    if (req.headers['content-type'] !== 'application/json') return error(415, 'local-invalid-text');
    const abort = new AbortController();
    res.once('close', () => { if (!res.writableEnded) abort.abort(); });
    req.once('aborted', () => abort.abort());
    const deadline = setTimeout(() => { abort.abort(); error(504, 'local-timeout'); }, 35000);
    try {
      let size = 0; const parts = [];
      for await (const part of req) {
        size += part.length;
        if (size > 8192) { error(413, 'local-invalid-text'); return; }
        parts.push(part);
      }
      let body;
      try { body = JSON.parse(Buffer.concat(parts)); } catch { return error(400, 'local-invalid-text'); }
      if (Object.keys(body || {}).length !== 1 || typeof body?.text !== 'string' || !body.text.trim() || body.text.length > 420) return error(400, 'local-invalid-text');
      const wav = await engine.synthesize(body.text, { signal: abort.signal });
      if (!abort.signal.aborted && !res.destroyed && !res.writableEnded) {
        res.writeHead(200, { 'content-type': 'audio/wav', 'content-length': wav.length }); res.end(wav);
      }
    } catch (err) { error(err?.code === 'local-busy' ? 409 : err?.code === 'local-timeout' ? 504 : 503, 'local-unavailable'); }
    finally { clearTimeout(deadline); }
  };
}

export function createPilotServer({ engine, token = randomBytes(24).toString('hex') }) {
  const handler = createPilotHandler({ engine, token, getPort: () => server.address().port, servePage: true });
  const server = http.createServer(handler);
  server.requestTimeout = 10000;
  server.headersTimeout = 10000;
  server.maxConnections = 8;
  return server;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const engine = createCpuEngine({ python: process.env.VABES_PILOT_PYTHON, model: process.env.VABES_PILOT_MODEL });
  const server = createPilotServer({ engine });
  server.listen(0, '127.0.0.1', () => console.log(`CPU pilot: http://127.0.0.1:${server.address().port}`));
  async function close() { server.closeAllConnections(); server.close(); await engine.close(); }
  process.once('SIGINT', close); process.once('SIGTERM', close);
}
