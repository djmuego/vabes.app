import { chatRequestAuthorized, LOCAL_ORIGIN_RX } from './monitor-chat-api.mjs';
import { getStackLibraryCatalog } from './vabes-stack-library.mjs';
import { appendStackSuggestion, publishCustomStack, loadCustomStacks } from './stack-library-contrib.mjs';

export const STACK_LIBRARY_API_PATHS = Object.freeze([
  '/api/stack-library',
  '/api/stack-library/suggest',
  '/api/stack-library/publish',
]);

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
 * @param {{ token: string, configDir: string, licenseActive?: () => boolean, log?: (m: string) => void }} deps
 */
export async function handleStackLibraryApi(req, res, deps) {
  const url = new URL(req.url || '/', 'http://127.0.0.1');
  const pathname = url.pathname;
  if (!STACK_LIBRARY_API_PATHS.includes(pathname)) return false;

  const origin = req.headers?.origin || req.headers?.Origin || '';
  if (origin && !LOCAL_ORIGIN_RX.test(String(origin))) {
    res.writeHead(403);
    res.end('forbidden');
    return true;
  }

  if (pathname === '/api/stack-library' && req.method === 'GET') {
    const custom = loadCustomStacks(deps.configDir);
    sendJson(res, {
      ok: true,
      ...getStackLibraryCatalog(custom),
      features: {
        suggest: true,
        ownerPublish: typeof deps.licenseActive === 'function' ? deps.licenseActive() === true : false,
      },
    });
    return true;
  }

  if (!chatRequestAuthorized(req, deps.token)) {
    res.writeHead(403);
    res.end('forbidden');
    return true;
  }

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
