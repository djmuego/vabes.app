/** User suggestions and owner-published custom stacks (local files only). */
import fs from 'node:fs';
import path from 'node:path';

const SUGGEST_FILE = 'stack-library-suggestions.jsonl';
const CUSTOM_FILE = 'stack-library-custom.json';
const ID_RX = /^[a-z0-9][a-z0-9-]{1,48}$/;
const URL_RX = /^https:\/\/[^\s<>"']+$/i;

export function stackLibraryPaths(configDir) {
  return {
    suggest: path.join(configDir, SUGGEST_FILE),
    custom: path.join(configDir, CUSTOM_FILE),
  };
}

function ensureDir(configDir) {
  fs.mkdirSync(configDir, { recursive: true });
}

/**
 * @param {string} configDir
 */
export function loadCustomStacks(configDir) {
  const { custom } = stackLibraryPaths(configDir);
  try {
    const raw = JSON.parse(fs.readFileSync(custom, 'utf8'));
  return Array.isArray(raw?.entries) ? raw.entries : [];
  } catch {
    return [];
  }
}

/**
 * @param {string} configDir
 * @param {{ kind: 'repo'|'stack', title?: string, repository?: string, summary?: string, contact?: string, linkKind?: string, previewedAt?: string }} body
 */
export function appendStackSuggestion(configDir, body) {
  const kind = body.kind === 'stack' ? 'stack' : 'repo';
  const title = String(body.title || '').trim().slice(0, 120);
  const repository = String(body.repository || '').trim().slice(0, 400);
  const summary = String(body.summary || '').trim().slice(0, 800);
  const contact = String(body.contact || '').trim().slice(0, 120);
  if (!title || title.length < 3) return { ok: false, error: 'title' };
  if (kind === 'repo') {
    if (!URL_RX.test(repository)) return { ok: false, error: 'repository' };
  } else if (!summary || summary.length < 20) return { ok: false, error: 'summary' };
  ensureDir(configDir);
  const line = JSON.stringify({
    at: new Date().toISOString(),
    kind,
    title,
    repository: repository || undefined,
    summary: summary || undefined,
    contact: contact || undefined,
    linkKind: body.linkKind ? String(body.linkKind).slice(0, 24) : undefined,
    previewedAt: body.previewedAt ? String(body.previewedAt).slice(0, 40) : undefined,
  });
  fs.appendFileSync(stackLibraryPaths(configDir).suggest, line + '\n', 'utf8');
  return { ok: true };
}

/**
 * Owner publish (requires licenseActive gate in API).
 * @param {string} configDir
 * @param {{ id: string, titleRu: string, titleEn?: string, summaryRu: string, summaryEn?: string, paths?: string[], license?: string, repository?: string }} entry
 */
export function publishCustomStack(configDir, entry) {
  const id = String(entry.id || '').trim().toLowerCase();
  if (!ID_RX.test(id)) return { ok: false, error: 'id' };
  const titleRu = String(entry.titleRu || '').trim().slice(0, 120);
  const summaryRu = String(entry.summaryRu || '').trim().slice(0, 500);
  if (!titleRu || !summaryRu) return { ok: false, error: 'fields' };
  const paths = (entry.paths || []).filter((p) => typeof p === 'string').slice(0, 12);
  const next = {
    id,
    order: 50,
    titleRu,
    titleEn: String(entry.titleEn || titleRu).slice(0, 120),
    summaryRu,
    summaryEn: String(entry.summaryEn || summaryRu).slice(0, 500),
    status: 'reference',
    paths,
    reuse: String(entry.reuse || '').slice(0, 200),
    ...(entry.license ? { license: String(entry.license).slice(0, 80) } : {}),
    ...(entry.repository && URL_RX.test(entry.repository) ? { repository: entry.repository } : {}),
    source: 'owner-upload',
    uploadedAt: new Date().toISOString(),
  };
  ensureDir(configDir);
  const file = stackLibraryPaths(configDir).custom;
  let list = [];
  try {
    const raw = JSON.parse(fs.readFileSync(file, 'utf8'));
    list = Array.isArray(raw?.entries) ? raw.entries : [];
  } catch {
    list = [];
  }
  if (list.some((e) => e.id === id)) return { ok: false, error: 'duplicate' };
  list.push(next);
  const tmp = file + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify({ entries: list }, null, 2), 'utf8');
  fs.renameSync(tmp, file);
  return { ok: true, entry: next };
}
