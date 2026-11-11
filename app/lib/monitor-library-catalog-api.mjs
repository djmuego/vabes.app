import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chatRequestAuthorized, LOCAL_ORIGIN_RX } from './monitor-chat-api.mjs';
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
 * @param {{ token: string, log?: (m: string) => void }} deps
 */
export async function handleLibraryCatalogApi(req, res, deps) {
  const url = new URL(req.url || '/', 'http://127.0.0.1');
  if (url.pathname !== LIBRARY_CATALOG_API_PATH) return false;

  const origin = req.headers?.origin || req.headers?.Origin || '';
  if (origin && !LOCAL_ORIGIN_RX.test(String(origin))) {
    res.writeHead(403);
    res.end('forbidden');
    return true;
  }

  if (req.method !== 'GET') {
    res.writeHead(405);
    res.end('method');
    return true;
  }

  if (!chatRequestAuthorized(req, deps.token)) {
    res.writeHead(403);
    res.end('forbidden');
    return true;
  }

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
