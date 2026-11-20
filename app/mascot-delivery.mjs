import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { resolveCyberVabesMascotAsset } from './lib/mascot-cyber-vabes-delivery.mjs';

const PROJECT_ROOT = fileURLToPath(new URL('../', import.meta.url));
const MARKER = '<!-- VABES_MASCOT_THEMES -->';
const SCRIPT_NAMES = ['display-wing-bind.js', 'theme-art.js', 'theme-motion.js', 'activity-state.js', 'theme-settings.js'];
// Explicit archive routes remain available; the retired experiment is never auto-mounted.
const ARCHIVE_SCRIPT_NAMES = ['cyber-home-board-runtime.js', 'cyber-frame.js', 'cyber-home.js'];
const ICON_IDS = ['planning', 'analysis', 'coding', 'architecture', 'testing', 'debugging', 'review', 'documentation', 'waiting', 'owner-decision'];
const TEAM_IDS = ['01-vabes', '02-bid', '03-ada', '04-ori', '05-evi', '06-sofa', '07-pip', '08-patch', '09-adam'];
const FILES = new Map([
  ['/mascot/vabes-mcp.svg', ['hub/mcp/assets/icon.svg', 'image/svg+xml']],
  ['/mascot/art/04-ori.svg', ['brand/agents/cartoon-team-v01/art/04-ori.svg', 'image/svg+xml']],
  ...['cyber-stage.html', 'cyber-stage.js', 'cyber-stage.css'].map(name => [
    '/mascot/' + name,
    ['app/mascot/' + name, name.endsWith('.html') ? 'text/html; charset=utf-8' : name.endsWith('.css') ? 'text/css; charset=utf-8' : 'text/javascript; charset=utf-8'],
  ]),
  ...['team-art.js', 'preview-team.js'].map(name => ['/mascot/' + name, ['app/mascot/' + name, 'text/javascript; charset=utf-8']]),
  ...TEAM_IDS.flatMap(id => ['master', 'turnaround'].map(view => {
    const file = (id === '01-vabes' || id === '09-adam') ? view + '.png' : view === 'master' && id === '03-ada' ? 'master-transparent-v2.png' : view + '-transparent.png';
    return ['/mascot/team/refs/' + id + '/' + view + '.png', ['brand/agents/chibi-team-v01/' + id + '/' + file, 'image/png']];
  })),
  ...[...SCRIPT_NAMES, ...ARCHIVE_SCRIPT_NAMES].map(name => [
    '/mascot/' + name,
    name === 'cyber-home-board-runtime.js'
      ? ['app/cyber-home-board-runtime.js', 'text/javascript; charset=utf-8']
      : ['app/mascot/' + name, 'text/javascript; charset=utf-8'],
  ]),
  ['/mascot/preview', ['app/mascot/preview.html', 'text/html; charset=utf-8']],
  ['/mascot/preview.html', ['app/mascot/preview.html', 'text/html; charset=utf-8']],
  ['/mascot/preview.js', ['app/mascot/preview.js', 'text/javascript; charset=utf-8']],
  ['/mascot/preview.css', ['app/mascot/preview.css', 'text/css; charset=utf-8']],
  ['/mascot/cyber-vabes-lab.js', ['app/mascot/cyber-vabes-lab.js', 'text/javascript; charset=utf-8']],
  ['/mascot/cyber-preview-style.js', ['app/mascot/cyber-preview-style.js', 'text/javascript; charset=utf-8']],
  ['/mascot/display-wing-motion.js', ['app/display-wing-motion.js', 'text/javascript; charset=utf-8']],
  ['/mascot/display-wing-bind.js', ['app/display-wing-bind.js', 'text/javascript; charset=utf-8']],
  ['/mascot/natural-art.js', ['widget/owl-art.js', 'text/javascript; charset=utf-8']],
  ['/mascot/natural-owl.js', ['widget/vabes-owl.js', 'text/javascript; charset=utf-8']],
  ...ICON_IDS.flatMap(id => [96, 192].map(size => ['/mascot/icons/' + id + '-' + size + '.webp', ['brand/mascot/activity-icons-v01/runtime/' + id + '-' + size + '.webp', 'image/webp']]))
]);

// Extend only the served response; concurrent dashboard source edits stay untouched.
export function attachMascotThemes(html) {
  if (typeof html !== 'string') throw new TypeError('Dashboard HTML must be a string');
  if (html.includes(MARKER)) return html;
  const scripts = MARKER + '\n' + SCRIPT_NAMES.map(name => '<script src="/mascot/' + name + '"></script>').join('\n') + '\n';
  return /<\/body\s*>/i.test(html) ? html.replace(/<\/body\s*>/i, close => scripts + close) : html + '\n' + scripts;
}

// Explicit mappings deliberately exclude arbitrary project files, API and control routes.
export function serveMascotRequest(req, res, { projectRoot = PROJECT_ROOT } = {}) {
  const pathname = String(req.url || '').split('?')[0];
  if (pathname !== '/mascot' && !pathname.startsWith('/mascot/')) return false;
  if (req.method !== 'GET' && req.method !== 'HEAD') return false;
  const head = req.method === 'HEAD';
  const headers = { 'x-content-type-options': 'nosniff', 'cache-control': 'no-cache', 'cross-origin-resource-policy': 'same-origin' };
  const fail = code => { res.writeHead(code, { ...headers, 'content-length': '0' }); res.end(); return true; };
  if (pathname.includes('%') || pathname.includes('\\') || pathname.includes('//') || pathname.split('/').some(segment => segment === '.' || segment === '..')) return fail(400);
  const cyber = resolveCyberVabesMascotAsset(pathname);
  const entry = cyber ? [cyber.relPath, cyber.contentType] : FILES.get(pathname);
  if (!entry) return fail(404);
  let bytes;
  try { bytes = fs.readFileSync(path.join(projectRoot, entry[0])); }
  catch { return fail(404); }
  res.writeHead(200, { ...headers, 'content-type': entry[1], 'content-length': String(bytes.length) });
  res.end(head ? undefined : bytes);
  return true;
}
