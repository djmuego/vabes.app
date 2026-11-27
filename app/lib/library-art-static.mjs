/** Read-only explicit routes for the three library illustrations. */
import fs from 'node:fs';
import path from 'node:path';

const PREFIX = '/assets/library-ux-1119/';
const FILES = new Map([
  [`${PREFIX}empty-library.webp`, 'empty-library.webp'],
  [`${PREFIX}cover-guides.webp`, 'cover-guides.webp'],
  [`${PREFIX}cover-practice.webp`, 'cover-practice.webp'],
]);

export function serveLibraryArt(req, res, appDir) {
  const pathname = String(req.url || '').split('?')[0];
  if (!pathname.startsWith(PREFIX)) return false;
  const fail = status => { res.writeHead(status, { 'content-length': '0', 'x-content-type-options': 'nosniff' }); res.end(); return true; };
  if (pathname.includes('%') || pathname.includes('\\') || pathname.includes('//') || pathname.split('/').some(part => part === '.' || part === '..')) return fail(400);
  const name = FILES.get(pathname);
  if (!name) return fail(404);
  if (req.method !== 'GET' && req.method !== 'HEAD') return fail(405);
  const file = path.join(appDir, 'assets', 'library-ux-1119', name);
  let bytes;
  try {
    if (!fs.lstatSync(file).isFile() || fs.lstatSync(file).isSymbolicLink()) return fail(404);
    bytes = fs.readFileSync(file);
  } catch { return fail(404); }
  res.writeHead(200, { 'content-type': 'image/webp', 'content-length': String(bytes.length), 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' });
  res.end(req.method === 'HEAD' ? undefined : bytes);
  return true;
}
