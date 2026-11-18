/** Serve the allowlisted dashboard browser modules and release sound cues. */
import fs from 'node:fs';
import path from 'node:path';

const MODULES = new Map([
  ['/settings-connections-runtime.mjs', 'settings-connections-runtime.mjs'],
  ['/lib/planning-compose-options.mjs', path.join('lib', 'planning-compose-options.mjs')],
  ['/lib/library-professions-stub-ui.mjs', path.join('lib', 'library-professions-stub-ui.mjs')],
  ['/lib/library-professions-stub-envelope.mjs', path.join('lib', 'library-professions-stub-envelope.mjs')],
  ['/lib/knowledge-catalog-phase01.mjs', path.join('lib', 'knowledge-catalog-phase01.mjs')],
  ['/lib/library-presentation.mjs', path.join('lib', 'library-presentation.mjs')],
  ['/voice-cpu-pilot/message-playback.mjs', path.join('voice-cpu-pilot', 'message-playback.mjs')],
  ['/voice-cpu-pilot/client.mjs', path.join('voice-cpu-pilot', 'client.mjs')],
  ['/lib/monitor-status-transport-page.mjs', path.join('lib', 'monitor-status-transport-page.mjs')],
  ['/monitor-status-transport-client.mjs', 'monitor-status-transport-client.mjs'],
]);

const CUES = new Set([
  '/brand/agents/chat-sounds-1119/mic-ready-soft.wav',
  '/brand/agents/chat-sounds-1119/message-sent-soft.wav',
  '/brand/agents/chat-sounds-1119/notification-soft.wav',
]);

export function serveDashboardBrowserModule(req, res, appDir) {
  const pathname = String(req.url || '').split('?')[0];
  const cue = CUES.has(pathname);
  const relative = cue ? pathname.slice(1) : MODULES.get(pathname);
  if (!relative) return false;
  if (req.method !== 'GET') {
    res.writeHead(405);
    res.end('method not allowed');
    return true;
  }
  const file = path.join(appDir, relative);
  try {
    const body = fs.readFileSync(file);
    const mime = cue ? 'audio/wav' : 'text/javascript; charset=utf-8';
    res.writeHead(200, { 'content-type': mime, 'cache-control': 'no-store' });
    res.end(body);
  } catch {
    res.writeHead(404);
    res.end('not found');
  }
  return true;
}