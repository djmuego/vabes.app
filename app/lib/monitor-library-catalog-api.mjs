import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { authorizeLocalRequest } from './local-request-auth.mjs';

function resolveRequestPort(req, deps) {
  if (deps.port != null) return Number(deps.port);
  const host = String(req?.headers?.host || '');
  const m = host.match(/:(\d+)$/);
  return m ? Number(m[1]) : 7090;
}

function denyUnlessCatalogAuthorized(req, res, deps) {
  const auth = authorizeLocalRequest(req, {
    token: deps.token,
    port: resolveRequestPort(req, deps),
    requireToken: true,
  });
  if (!auth.ok) {
    res.writeHead(403);
    res.end('forbidden');
    return false;
  }
  return true;
}
import { buildLibraryApprovedView } from './library-approved-view.mjs';
import {
  buildKnowledgeCatalogCards,
  libraryChipOptionsForUi,
  libraryFrozenSectionsForUi,
  libraryTabOptionsForUi,
} from './knowledge-catalog-phase01.mjs';

export const LIBRARY_CATALOG_API_PATH = '/api/library/catalog';

const PROJECT_ROOT = fileURLToPath(new URL('../../', import.meta.url));

function sendJson(res, obj, code = 200) {
  res.writeHead(code, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' });
  res.end(JSON.stringify(obj));
}

/**
 * @param {import('node:http').IncomingMessage} req
 * @param {import('node:http').ServerResponse} res
 * @param {{ token: string, port?: number, log?: (m: string) => void }} deps
 */
export async function handleLibraryCatalogApi(req, res, deps) {
  const url = new URL(req.url || '/', 'http://127.0.0.1');
  if (url.pathname !== LIBRARY_CATALOG_API_PATH) return false;

  if (req.method !== 'GET') {
    res.writeHead(405);
    res.end('method');
    return true;
  }

  if (!denyUnlessCatalogAuthorized(req, res, deps)) return true;

  const language = url.searchParams.get('lang') === 'en' ? 'en' : 'ru';
  const audienceParam = url.searchParams.get('audience');
  const audience =
    audienceParam === 'learners' || audienceParam === 'teachers'
      ? audienceParam
      : 'internal';

  try {
    const root = path.resolve(PROJECT_ROOT);
    const view = await buildLibraryApprovedView({ root, audience });
    const cards = buildKnowledgeCatalogCards(view.entries, language);
    sendJson(res, {
      ok: true,
      phase: '0+1',
      language,
      audience,
      tabs: libraryTabOptionsForUi(language),
      chips: libraryChipOptionsForUi(language),
      frozen: libraryFrozenSectionsForUi(language),
      cards,
      stacksLegacy: true,
      empty: cards.length === 0,
    });
  } catch (e) {
    deps.log?.(`library catalog error ${e?.message || e}`);
    sendJson(res, { ok: false, error: 'catalog-unavailable', phase: '0+1' }, 500);
  }
  return true;
}
