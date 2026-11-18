import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { authorizeLocalRequest } from './local-request-auth.mjs';

function resolveRequestPort(req, deps) {
  if (deps.port != null) return Number(deps.port);
  const host = String(req?.headers?.host || '');
  const m = host.match(/:(\d+)$/);
  return m ? Number(m[1]) : 7090;
}

function denyUnlessStackAuthorized(req, res, deps, { requireToken = true } = {}) {
  const auth = authorizeLocalRequest(req, {
    token: deps.token,
    port: resolveRequestPort(req, deps),
    requireToken,
  });
  if (!auth.ok) {
    res.writeHead(403);
    res.end('forbidden');
    return false;
  }
  return true;
}
import { getStackLibraryCatalog } from './vabes-stack-library.mjs';
import { appendStackSuggestion, publishCustomStack, loadCustomStacks } from './stack-library-contrib.mjs';
import { fetchLinkPreview } from './stack-library-link-preview.mjs';
import { KNOWLEDGE_LINK_SUBSECTIONS } from './knowledge-library-structure.mjs';

export const STACK_LIBRARY_API_PATHS = Object.freeze([
  '/api/stack-library',
  '/api/stack-library/suggest',
  '/api/stack-library/publish',
  '/api/stack-library/preview',
  '/api/stack-library/read',
]);

const METHODOLOGY_ENTRY_ID = 'vabes-business-obsidian-method';
const METHODOLOGY_DOCUMENT = '.business/Методика Vibe — полный пакет для базы знаний.md';
const PROJECT_ROOT = fileURLToPath(new URL('../../', import.meta.url));

function readBuiltInMethodology() {
  const root = fs.realpathSync(PROJECT_ROOT);
  const file = fs.realpathSync(path.join(root, METHODOLOGY_DOCUMENT));
  const rel = path.relative(root, file);
  if (!rel || rel.startsWith('..') || path.isAbsolute(rel)) throw new Error('outside-project');
  if (fs.statSync(file).size > 200_000) throw new Error('document-too-large');
  return fs.readFileSync(file, 'utf8');
}

function sendJson(res, obj, code = 200) {
  res.writeHead(code, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' });
  res.end(JSON.stringify(obj));
}

function readBody(req, limit = 16000) {
  return new Promise((resolve, reject) => {
    let raw = '';
    req.on('data', (c) => {
      raw += c;
      if (raw.length > limit) {
        reject(new Error('too-large'));
        req.destroy();
      }
    });
    req.on('end', () => {
      try {
        resolve(JSON.parse(raw || '{}'));
      } catch {
        reject(new Error('bad-json'));
      }
    });
    req.on('error', reject);
  });
}

/**
 * @param {import('node:http').IncomingMessage} req
 * @param {import('node:http').ServerResponse} res
 * @param {{ token: string, port?: number, configDir: string, licenseActive?: () => boolean, log?: (m: string) => void }} deps
 */
export async function handleStackLibraryApi(req, res, deps) {
  const url = new URL(req.url || '/', 'http://127.0.0.1');
  const pathname = url.pathname;
  if (!STACK_LIBRARY_API_PATHS.includes(pathname)) return false;

  if (pathname === '/api/stack-library' && req.method === 'GET') {
    if (!denyUnlessStackAuthorized(req, res, deps, { requireToken: false })) return true;
    const custom = loadCustomStacks(deps.configDir);
    sendJson(res, {
      ok: true,
      ...getStackLibraryCatalog(custom),
      knowledgeSubsections: KNOWLEDGE_LINK_SUBSECTIONS,
      features: {
        suggest: true,
        linkPreview: true,
        ownerPublish: typeof deps.licenseActive === 'function' ? deps.licenseActive() === true : false,
      },
    });
    return true;
  }

  if (pathname === '/api/stack-library/read' && req.method === 'GET') {
    if (!denyUnlessStackAuthorized(req, res, deps)) return true;
    if (url.searchParams.get('id') !== METHODOLOGY_ENTRY_ID) {
      sendJson(res, { ok: false, error: 'not-found' }, 404);
      return true;
    }
    try {
      sendJson(res, {
        ok: true,
        id: METHODOLOGY_ENTRY_ID,
        version: '1.0.0',
        source: METHODOLOGY_DOCUMENT,
        content: readBuiltInMethodology(),
      });
    } catch {
      sendJson(res, { ok: false, error: 'document-unavailable' }, 503);
    }
    return true;
  }

  if (pathname === '/api/stack-library/preview' && req.method === 'POST') {
    if (!denyUnlessStackAuthorized(req, res, deps)) return true;
    try {
      const body = await readBody(req, 4000);
      const url = String(body.url || '').trim();
      const out = await fetchLinkPreview(url, { timeoutMs: 2800, fetchImpl: deps.fetch });
      if (!out.ok) {
        sendJson(res, { ok: false, error: out.error }, 400);
        return true;
      }
      sendJson(res, { ok: true, preview: out.preview });
    } catch (e) {
      sendJson(res, { ok: false, error: String(e?.message || e) }, 400);
    }
    return true;
  }

  if (!denyUnlessStackAuthorized(req, res, deps)) return true;

  if (pathname === '/api/stack-library/suggest' && req.method === 'POST') {
    try {
      const body = await readBody(req);
      const out = appendStackSuggestion(deps.configDir, body);
      if (!out.ok) {
        sendJson(res, { ok: false, error: out.error }, 400);
        return true;
      }
      deps.log?.('stack-library suggest ' + (body.title || ''));
      sendJson(res, { ok: true });
    } catch (e) {
      sendJson(res, { ok: false, error: String(e?.message || e) }, 400);
    }
    return true;
  }

  if (pathname === '/api/stack-library/publish' && req.method === 'POST') {
    if (typeof deps.licenseActive !== 'function' || deps.licenseActive() !== true) {
      sendJson(res, { ok: false, error: 'license-required' }, 403);
      return true;
    }
    try {
      const body = await readBody(req);
      const out = publishCustomStack(deps.configDir, body);
      if (!out.ok) {
        sendJson(res, { ok: false, error: out.error }, 400);
        return true;
      }
      deps.log?.('stack-library publish ' + body.id);
      sendJson(res, { ok: true, entry: out.entry });
    } catch (e) {
      sendJson(res, { ok: false, error: String(e?.message || e) }, 400);
    }
    return true;
  }

  res.writeHead(405);
  res.end('method not allowed');
  return true;
}
