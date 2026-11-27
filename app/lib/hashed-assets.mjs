/** Immutable hashed files under app/assets/ (AUD-14 stage 1 item 1). */
import fs from 'node:fs';
import path from 'node:path';
import { createReadStream } from 'node:fs';
import crypto from 'node:crypto';

const PREFIX = '/assets/';
const ROUTE = /^\/assets\/([A-Za-z0-9][A-Za-z0-9._-]*)\.([0-9a-f]{8,64})\.([A-Za-z0-9]+)$/;
const TYPES = new Map([
  ['css', 'text/css; charset=utf-8'],
  ['js', 'text/javascript; charset=utf-8'],
  ['mjs', 'text/javascript; charset=utf-8'],
  ['json', 'application/json; charset=utf-8'],
  ['svg', 'image/svg+xml'],
  ['webp', 'image/webp'],
  ['png', 'image/png'],
  ['woff2', 'font/woff2'],
  ['wav', 'audio/wav'],
  ['mp3', 'audio/mpeg'],
]);

export function contentTypeForExt(ext) {
  return TYPES.get(String(ext || '').toLowerCase()) || 'application/octet-stream';
}

export function loadHashedAssetManifest(appDir) {
  const file = path.join(appDir, 'assets', 'manifest.json');
  return JSON.parse(fs.readFileSync(file, 'utf8'));
}

function fail(res, status) {
  res.writeHead(status, { 'content-length': '0', 'x-content-type-options': 'nosniff' });
  res.end();
  return true;
}

function unsafePath(pathname) {
  return pathname.includes('%')
    || pathname.includes('\\')
    || pathname.includes('//')
    || pathname.split('/').some(part => part === '.' || part === '..');
}

export function shortFileHash(bytes) {
  return crypto.createHash('sha256').update(bytes).digest('hex').slice(0, 16);
}

export function serveHashedAsset(req, res, appDir, manifest = loadHashedAssetManifest(appDir)) {
  const pathname = String(req.url || '').split('?')[0];
  if (!pathname.startsWith(PREFIX)) return false;
  if (unsafePath(pathname)) return fail(res, 400);
  const match = ROUTE.exec(pathname);
  if (!match) return fail(res, 404);
  if (req.method !== 'GET' && req.method !== 'HEAD') return fail(res, 405);
  const key = `${match[1]}.${match[2]}.${match[3]}`;
  const entry = manifest.entries?.[key];
  if (!entry?.path) return fail(res, 404);
  const file = path.join(appDir, 'assets', entry.path);
  let stat;
  try {
    stat = fs.lstatSync(file);
    if (!stat.isFile() || stat.isSymbolicLink()) return fail(res, 404);
  } catch {
    return fail(res, 404);
  }
  const hash = shortFileHash(fs.readFileSync(file));
  if (hash !== match[2]) return fail(res, 404);
  const type = entry.type || contentTypeForExt(match[3]);
  const headers = {
    'content-type': type,
    'content-length': String(stat.size),
    'cache-control': 'public, max-age=31536000, immutable',
    'x-content-type-options': 'nosniff',
  };
  res.writeHead(200, headers);
  if (req.method === 'HEAD') return void res.end();
  const stream = createReadStream(file);
  stream.on('error', () => { if (!res.headersSent) fail(res, 404); else res.destroy(); });
  stream.pipe(res);
  return true;
}