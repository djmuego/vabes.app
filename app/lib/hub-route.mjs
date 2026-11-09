import fs from 'node:fs';
import path from 'node:path';

/** Canonical Hub map URLs (replaces deleted galaxy-preview static tree). */
const HUB_PATHS = new Set(['/galaxy', '/galaxy/', '/galaxy/index.html']);

/** Legacy /hub* — redirect to canonical /galaxy/ */
const LEGACY_HUB_PATHS = new Set(['/hub', '/hub/', '/hub/index.html']);

const MISSING_BODY = 'Хаб ещё не собран';

/**
 * @param {string} pathname URL pathname only (no query).
 */
export function matchHubPath(pathname) {
  if (typeof pathname !== 'string') return false;
  if (pathname.includes('\\')) return false;
  if (pathname.includes('..')) return false;
  if (pathname.includes('//')) return false;
  if (pathname.includes('%')) return false;
  return HUB_PATHS.has(pathname);
}

export function matchLegacyHubPath(pathname) {
  if (typeof pathname !== 'string') return false;
  if (pathname.includes('\\') || pathname.includes('..') || pathname.includes('//') || pathname.includes('%')) {
    return false;
  }
  return LEGACY_HUB_PATHS.has(pathname);
}

/**
 * @param {string} repoRoot Repository root (parent of app/).
 */
export function hubFile(repoRoot) {
  return path.join(repoRoot, 'hub', 'index.html');
}

/**
 * Serve GET /galaxy* Hub map; redirect legacy /hub* to /galaxy/. Returns true if handled.
 * @param {import('node:http').IncomingMessage} req
 * @param {import('node:http').ServerResponse} res
 * @param {{ appDir: string, repoRoot?: string, exists?: (p: string) => boolean, readFile?: (p: string) => Buffer | string }} options
 */
export function handleHubRoute(req, res, options) {
  const pathname = new URL(req.url || '/', 'http://127.0.0.1').pathname;
  if (req.method !== 'GET') return false;

  if (matchLegacyHubPath(pathname)) {
    res.writeHead(301, { Location: '/galaxy/', 'cache-control': 'no-store' });
    res.end();
    return true;
  }

  if (!matchHubPath(pathname)) return false;

  const repoRoot = options.repoRoot ?? path.join(options.appDir, '..');
  const file = hubFile(repoRoot);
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

export { MISSING_BODY as hubMissingBody };
