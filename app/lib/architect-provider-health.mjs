import fs from 'node:fs';
import path from 'node:path';
import { probePlanningArchitectCli } from './planning-architect-cli.mjs';

export const ARCHITECT_FAILOVER_PROVIDERS = Object.freeze(['claude', 'cursor', 'codex']);
export const DEFAULT_FAILOVER_ORDER = Object.freeze(['claude', 'cursor', 'codex']);

const TEN_MIN_MS = 10 * 60 * 1000;
const THIRTY_MIN_MS = 30 * 60 * 1000;
const FIVE_MIN_MS = 5 * 60 * 1000;

function emptyProviderRow() {
  return {
    installed: null,
    version: null,
    lastOkAt: null,
    lastFailure: null,
    blockedUntil: null,
    consecutiveFailures: 0,
    firstEventMs: null,
  };
}

function defaultState() {
  /** @type {Record<string, ReturnType<typeof emptyProviderRow>>} */
  const providers = {};
  for (const id of ARCHITECT_FAILOVER_PROVIDERS) providers[id] = emptyProviderRow();
  return { version: 1, providers };
}

function readJson(filePath, fallback) {
  try {
    return JSON.parse(fs.readFileSync(filePath, 'utf8'));
  } catch {
    return fallback;
  }
}

function writeJsonAtomic(filePath, value) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  const tmp = `${filePath}.tmp`;
  fs.writeFileSync(tmp, `${JSON.stringify(value, null, 2)}\n`, 'utf8');
  fs.renameSync(tmp, filePath);
}

function mergeLoaded(raw) {
  const base = defaultState();
  if (!raw || typeof raw !== 'object') return base;
  for (const id of ARCHITECT_FAILOVER_PROVIDERS) {
    const row = raw.providers?.[id];
    if (!row || typeof row !== 'object') continue;
    base.providers[id] = { ...emptyProviderRow(), ...row };
  }
  return base;
}

function blockUntilForFailure(kind, retryAt, nowMs, consecutiveFailures) {
  const kindId = String(kind || 'unknown');
  if (kindId === 'limit') {
    if (retryAt) {
      const t = new Date(retryAt).getTime();
      return Number.isFinite(t) ? t : nowMs + THIRTY_MIN_MS;
    }
    return nowMs + THIRTY_MIN_MS;
  }
  if (kindId === 'auth' || kindId === 'usage' || kindId === 'not-installed') {
    return nowMs + TEN_MIN_MS;
  }
  if ((kindId === 'timeout' || kindId === 'empty' || kindId === 'unknown') && consecutiveFailures >= 3) {
    return nowMs + FIVE_MIN_MS;
  }
  return null;
}

/**
 * @param {{ owlDir: string, now?: () => number, probe?: typeof probePlanningArchitectCli }} opts
 */
export function createArchitectProviderHealthStore(opts) {
  const owlDir = String(opts.owlDir || '');
  const nowFn = typeof opts.now === 'function' ? opts.now : () => Date.now();
  const probe = opts.probe || probePlanningArchitectCli;
  const filePath = path.join(owlDir, 'architect-provider-health.json');
  let state = mergeLoaded(readJson(filePath, null));

  const persist = () => {
    if (!owlDir) return;
    writeJsonAtomic(filePath, state);
  };

  const touchFirstEvent = (row, atMs) => {
    if (row.firstEventMs == null) row.firstEventMs = atMs;
  };

  const refreshInstalled = (lang = 'ru') => {
    for (const id of ARCHITECT_FAILOVER_PROVIDERS) {
      const row = state.providers[id];
      const p = probe(id, lang);
      row.installed = p.ok === true;
      row.version = p.executable ? path.basename(String(p.executable)) : null;
    }
    persist();
    return state;
  };

  const recordSuccess = (provider, meta = {}) => {
    const id = String(provider || '').toLowerCase();
    if (!state.providers[id]) return;
    const nowMs = typeof meta.at === 'number' ? meta.at : nowFn();
    const row = state.providers[id];
    row.lastOkAt = new Date(nowMs).toISOString();
    row.consecutiveFailures = 0;
    row.blockedUntil = null;
    touchFirstEvent(row, nowMs);
    row.installed = true;
    if (meta.version) row.version = String(meta.version);
    persist();
  };

  const recordFailure = (provider, failure = {}) => {
    const id = String(provider || '').toLowerCase();
    if (!state.providers[id]) return;
    const nowMs = typeof failure.at === 'number' ? failure.at : nowFn();
    const kind = String(failure.class || 'unknown');
    const row = state.providers[id];
    row.consecutiveFailures = (row.consecutiveFailures || 0) + 1;
    row.lastFailure = {
      at: new Date(nowMs).toISOString(),
      class: kind,
      retryAt: failure.retryAt ? String(failure.retryAt) : null,
      detail: failure.detail ? String(failure.detail).slice(0, 600) : '',
    };
    touchFirstEvent(row, nowMs);
    const blocked = blockUntilForFailure(kind, failure.retryAt || null, nowMs, row.consecutiveFailures);
    if (blocked != null) row.blockedUntil = new Date(blocked).toISOString();
    if (kind === 'not-installed') row.installed = false;
    persist();
  };

  const isAvailable = (provider, nowMs = nowFn()) => {
    const id = String(provider || '').toLowerCase();
    const row = state.providers[id];
    if (!row) return false;
    if (row.blockedUntil) {
      const until = new Date(row.blockedUntil).getTime();
      if (Number.isFinite(until) && until > nowMs) return false;
    }
    return true;
  };

  const projection = () => {
    const providers = {};
    for (const id of ARCHITECT_FAILOVER_PROVIDERS) {
      const row = state.providers[id];
      providers[id] = {
        installed: row.installed,
        version: row.version,
        lastOkAt: row.lastOkAt,
        lastFailure: row.lastFailure,
        blockedUntil: row.blockedUntil,
        consecutiveFailures: row.consecutiveFailures,
        firstEventMs: row.firstEventMs,
        available: isAvailable(id),
      };
    }
    return { providers };
  };

  const publicProjection = () => {
    const base = projection();
    const providers = {};
    for (const id of ARCHITECT_FAILOVER_PROVIDERS) {
      const row = base.providers[id];
      let lastFailure = null;
      if (row.lastFailure && typeof row.lastFailure === 'object') {
        lastFailure = {
          at: row.lastFailure.at,
          class: row.lastFailure.class,
          retryAt: row.lastFailure.retryAt ?? null,
        };
      }
      providers[id] = { ...row, lastFailure };
    }
    return { providers };
  };

  const loadFromDisk = () => {
    state = mergeLoaded(readJson(filePath, null));
    return state;
  };

  return {
    filePath,
    refreshInstalled,
    recordSuccess,
    recordFailure,
    isAvailable,
    projection,
    publicProjection,
    normalizeOrder: normalizeFailoverOrder,
    loadFromDisk,
    getState: () => state,
    setStateForTests(next) {
      state = mergeLoaded(next);
    },
  };
}

export function buildFailoverProviderOrder({ requested, order }) {
  const normalized = normalizeFailoverOrder(order);
  const req = String(requested || '').toLowerCase();
  if (!req || req === 'auto') return normalized;
  return [req, ...normalized.filter((id) => id !== req)];
}

export function normalizeFailoverOrder(order) {
  const seen = new Set();
  const out = [];
  for (const raw of Array.isArray(order) ? order : DEFAULT_FAILOVER_ORDER) {
    const id = String(raw || '').toLowerCase();
    if (!ARCHITECT_FAILOVER_PROVIDERS.includes(id) || seen.has(id)) continue;
    seen.add(id);
    out.push(id);
  }
  for (const id of DEFAULT_FAILOVER_ORDER) {
    if (!seen.has(id)) out.push(id);
  }
  return out;
}