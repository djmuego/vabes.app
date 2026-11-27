import { readFile } from 'node:fs/promises';
import { createPilotHandler } from './server.mjs';

/** Extend the reviewed pilot with exactly one static module, never arbitrary paths. */
export function createMessagePlaybackHandler(options) {
  const local = createPilotHandler(options);
  return async (req, res) => {
    if (req.method !== 'GET' || req.url !== '/voice-cpu-pilot/message-playback.mjs') return local(req, res);
    res.setHeader('cache-control', 'no-store');
    res.setHeader('x-content-type-options', 'nosniff');
    res.setHeader('referrer-policy', 'no-referrer');
    if (req.headers.host !== `127.0.0.1:${options.getPort()}`) {
      res.writeHead(403, { 'content-type': 'application/json' });
      res.end(JSON.stringify({ error: 'local-auth' })); return;
    }
    const content = await readFile(new URL('./message-playback.mjs', import.meta.url));
    res.writeHead(200, { 'content-type': 'text/javascript; charset=utf-8' }); res.end(content);
  };
}
