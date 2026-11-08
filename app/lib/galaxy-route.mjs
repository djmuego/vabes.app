import fs from 'node:fs';
import path from 'node:path';

/** @type {ReadonlySet<string>} */
const GALAXY_PATHS = new Set(['/galaxy', '/galaxy/', '/galaxy/index.html']);

const MISSING_BODY = 'Галактика ещё не собрана';

/**
 * @param {string} pathname URL pathname only (no query).
 */
export function matchGalaxyPath(pathname) {
  if (typeof pathname !== 'string') return false;
  if (pathname.includes('\\')) return false;
  if (pathname.includes('..')) return false;
  if (pathname.includes('//')) return false;
  if (pathname.includes('%')) return false;
  return GALAXY_PATHS.has(pathname);
}

/**
 * @param {string} repoRoot Repository root (parent of app/).
 */
export function galaxyFile(repoRoot) {
  return path.join(repoRoot, 'galaxy-preview', 'index.html');
}

/**
 * Serve GET /galaxy* when matched. Returns true if the request was handled.
 * @param {import('node:http').IncomingMessage} req
 * @param {import('node:http').ServerResponse} res
 * @param {{ appDir: string, repoRoot?: string, exists?: (p: string) => boolean, readFile?: (p: string) => Buffer | string }} options
 */
export function handleGalaxyRoute(req, res, options) {
  const pathname = new URL(req.url || '/', 'http://127.0.0.1').pathname;
  if (req.method !== 'GET' || !matchGalaxyPath(pathname)) return false;

  const repoRoot = options.repoRoot ?? path.join(options.appDir, '..');
  const file = galaxyFile(repoRoot);
  const exists = options.exists ?? ((p) => fs.existsSync(p));
  const readFile = options.readFile ?? ((p) => fs.readFileSync(p));

  if (!exists(file)) {
    res.writeHead(404, { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'no-store' });
    res.end(MISSING_BODY);
    return true;
  }

  const body = readFile(file);
  res.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' });
  res.end(body);
  return true;
}

export { MISSING_BODY as galaxyMissingBody };
