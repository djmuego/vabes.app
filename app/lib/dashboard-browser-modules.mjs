/** Serve only the browser modules used by dashboard settings. */
import fs from 'node:fs';
import path from 'node:path';

const MODULES = new Map([
  ['/settings-connections-runtime.mjs', 'settings-connections-runtime.mjs'],
  ['/lib/planning-compose-options.mjs', path.join('lib', 'planning-compose-options.mjs')],
  ['/lib/library-professions-stub-ui.mjs', path.join('lib', 'library-professions-stub-ui.mjs')],
  ['/lib/library-professions-stub-envelope.mjs', path.join('lib', 'library-professions-stub-envelope.mjs')],
  ['/lib/knowledge-catalog-phase01.mjs', path.join('lib', 'knowledge-catalog-phase01.mjs')],
  ['/lib/library-presentation.mjs', path.join('lib', 'library-presentation.mjs')],
]);

export function serveDashboardBrowserModule(req, res, appDir) {
  const pathname = String(req.url || '').split('?')[0];
  const relative = MODULES.get(pathname);
  if (!relative) return false;
  if (req.method !== 'GET') {
    res.writeHead(405);
    res.end('method not allowed');
    return true;
  }
  const file = path.join(appDir, relative);
  try {
    const body = fs.readFileSync(file);
    res.writeHead(200, { 'content-type': 'text/javascript; charset=utf-8', 'cache-control': 'no-store' });
    res.end(body);
  } catch {
    res.writeHead(404);
    res.end('not found');
  }
  return true;
}
