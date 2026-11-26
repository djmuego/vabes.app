import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');

export const ARCHITECT_MODEL_ID_RX = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,63}$/;
const CLI_PROVIDERS = Object.freeze(['claude', 'codex', 'cursor']);
const MAX_MODELS_PER_PROVIDER = 12;

const ZONE_OFFSET_MIN = Object.freeze({
  'asia/singapore': 8 * 60,
  'utc': 0,
  'europe/moscow': 3 * 60,
});

function readCodexModels(repoRoot = REPO_ROOT) {
  try {
    const raw = JSON.parse(fs.readFileSync(path.join(repoRoot, 'tools', 'codex-loop', 'config.json'), 'utf8'));
    const model = String(raw.model || 'gpt-6-luna').trim();
    const strong = String(raw.strongModel || model).trim();
    const ids = [...new Set([model, strong].filter(Boolean))];
    return { ids, default: model };
  } catch {
    return { ids: ['gpt-6-luna'], default: 'gpt-6-luna' };
  }
}

/** @param {string} [repoRoot] */
export function seedArchitectProviderProfiles(repoRoot = REPO_ROOT) {
  const codex = readCodexModels(repoRoot);
  return {
    claude: {
      default: 'sonnet',
      models: [
        { id: 'sonnet', label: 'Sonnet' },
        { id: 'opus', label: 'Opus' },
        { id: 'haiku', label: 'Haiku' },
      ],
    },
    codex: {
      default: codex.default,
      models: codex.ids.map((id) => ({ id, label: id })),
    },
    cursor: {
      default: 'composer-2.5',
      models: [
        { id: 'composer-2.5', label: 'Composer 2.5' },
        { id: 'auto', label: 'Auto' },
      ],
    },
  };
}

function normalizeModelRows(rows) {
  const out = [];
  const seen = new Set();
  for (const row of Array.isArray(rows) ? rows : []) {
    if (!row || typeof row !== 'object') continue;
    const id = String(row.id || '').trim();
    if (!ARCHITECT_MODEL_ID_RX.test(id) || seen.has(id)) continue;
    seen.add(id);
    const label = String(row.label || id).trim().slice(0, 80) || id;
    out.push({ id, label });
    if (out.length >= MAX_MODELS_PER_PROVIDER) break;
  }
  return out;
}

/** @param {unknown} saved @param {string} [repoRoot] */
export function mergeArchitectProviderProfiles(saved, repoRoot = REPO_ROOT) {
  const seed = seedArchitectProviderProfiles(repoRoot);
  const raw = saved && typeof saved === 'object' ? saved : {};
  /** @type {Record<string, { default: string, models: { id: string, label: string }[] }>} */
  const out = {};
  for (const provider of CLI_PROVIDERS) {
    const row = raw[provider] && typeof raw[provider] === 'object' ? raw[provider] : {};
    const models = normalizeModelRows(row.models);
    const mergedModels = models.length ? models : seed[provider].models;
    const def = String(row.default || '').trim();
    const defaultId = mergedModels.some((m) => m.id === def) ? def : seed[provider].default;
    out[provider] = { default: defaultId, models: mergedModels };
  }
  return out;
}

export function modelIdsForProvider(profiles, provider) {
  const id = String(provider || '').toLowerCase();
  const row = profiles?.[id];
  return Array.isArray(row?.models) ? row.models.map((m) => m.id) : [];
}

/**
 * @param {{ channel: string, modelId?: string|null, profiles: object, lang?: string, repoRoot?: string }}
 */
export function resolveArchitectModelRequest({ channel, modelId, profiles, lang = 'ru' }) {
  const ch = String(channel || '').toLowerCase();
  const merged = mergeArchitectProviderProfiles(profiles);
  if (!CLI_PROVIDERS.includes(ch)) {
    return { ok: false, message: lang === 'en' ? 'Unknown architect engine.' : 'Неизвестный движок архитектора.' };
  }
  const raw = modelId == null ? '' : String(modelId).trim();
  if (!raw) return { ok: true, modelId: null, modelLabel: 'default' };
  if (!ARCHITECT_MODEL_ID_RX.test(raw)) {
    return {
      ok: false,
      message: lang === 'en' ? 'Model id has forbidden characters.' : 'Идентификатор модели содержит запрещённые символы.',
    };
  }
  const allowed = modelIdsForProvider(merged, ch);
  if (!allowed.includes(raw)) {
    return {
      ok: false,
      message: lang === 'en'
        ? `Model "${raw}" is not in the list for ${ch}.`
        : `Модель «${raw}» не входит в список для ${ch}.`,
    };
  }
  const label = merged[ch].models.find((m) => m.id === raw)?.label || raw;
  return { ok: true, modelId: raw, modelLabel: label };
}

/**
 * @param {unknown} input @param {'ru'|'en'} lang @param {string} [repoRoot]
 */
export function sanitizeProviderProfilesPatch(input, lang = 'ru', repoRoot = REPO_ROOT) {
  if (!input || typeof input !== 'object') return { ok: true, profiles: null };
  const seed = seedArchitectProviderProfiles(repoRoot);
  /** @type {Record<string, { default: string, models: { id: string, label: string }[] }>} */
  const next = {};
  for (const provider of CLI_PROVIDERS) {
    const row = input[provider];
    if (!row || typeof row !== 'object') continue;
    const models = normalizeModelRows(row.models);
    if (!models.length) {
      return {
        ok: false,
        message: lang === 'en' ? `Provider ${provider}: at least one model required.` : `Провайдер ${provider}: нужна хотя бы одна модель.`,
      };
    }
    const def = String(row.default || '').trim();
    if (def && !models.some((m) => m.id === def)) {
      return {
        ok: false,
        message: lang === 'en' ? `Provider ${provider}: default model is not in the list.` : `Провайдер ${provider}: модель по умолчанию не в списке.`,
      };
    }
    next[provider] = { default: def && models.some((m) => m.id === def) ? def : models[0].id, models };
  }
  if (!Object.keys(next).length) return { ok: true, profiles: null };
  const merged = mergeArchitectProviderProfiles({ ...seed, ...next }, repoRoot);
  return { ok: true, profiles: merged };
}

export function projectProviderProfilesPublic(profiles, repoRoot = REPO_ROOT) {
  const merged = mergeArchitectProviderProfiles(profiles, repoRoot);
  const out = {};
  for (const provider of CLI_PROVIDERS) {
    out[provider] = {
      default: merged[provider].default,
      models: merged[provider].models.map((m) => ({ id: m.id, label: m.label })),
    };
  }
  return out;
}

export function architectModelRejectedMessage(channel, modelId, lang = 'ru') {
  const label = String(channel || '').toLowerCase() === 'claude' ? 'Claude'
    : String(channel || '').toLowerCase() === 'codex' ? 'Codex'
      : 'Cursor';
  const id = String(modelId || '').trim() || '?';
  return lang === 'en' ? `${label} rejected model ${id}` : `${label} не принял модель ${id}`;
}