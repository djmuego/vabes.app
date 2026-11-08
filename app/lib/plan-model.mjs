/** W143 PLAN-1: read/validate plan files; estimate-only totals (evidence in PLAN-2).
 *  Vabes: every managed project MUST have its own modules.json map (architect-owned module set). */

import fs from 'node:fs';
import path from 'node:path';

export const DEFAULT_WEIGHTS = Object.freeze({ S: 1, M: 2, L: 3 });

import {
  PROJECT_PRIORITY_TIERS,
  PROJECT_PRIORITY_DEFAULT_RANK,
  normalizeProjectPriority,
  compareProjectPriority,
  coerceProjectPriorityTier,
  tierFromNumericRank,
  projectPriorityTierIndex,
  projectPriorityFromSliderIndex,
  projectPriorityAriaText,
} from './project-priority.mjs';

export {
  PROJECT_PRIORITY_TIERS,
  PROJECT_PRIORITY_DEFAULT_RANK,
  normalizeProjectPriority,
  compareProjectPriority,
  coerceProjectPriorityTier,
  tierFromNumericRank,
  projectPriorityTierIndex,
  projectPriorityFromSliderIndex,
  projectPriorityAriaText,
};

/**
 * @param {unknown} status
 */
export function priorityFromStatus(status) {
  if (!status || typeof status !== 'object') return normalizeProjectPriority(null);
  return normalizeProjectPriority(/** @type {Record<string, unknown>} */ (status).priority);
}

/**
 * Unified completion phase for hub cards and API (`readiness.phase`).
 * @param {number | null | undefined} verified
 */
export function readinessPhaseFromVerified(verified) {
  if (verified == null || !Number.isFinite(Number(verified))) {
    return {
      id: 'none',
      tone: 'muted',
      label: { ru: 'Нет данных', en: 'No data' },
    };
  }
  const v = Number(verified);
  let id;
  let label;
  if (v >= 85) {
    id = 'finishing';
    label = { ru: 'Финиш', en: 'Finishing' };
  } else if (v >= 55) {
    id = 'build-out';
    label = { ru: 'Сборка', en: 'Build-out' };
  } else if (v >= 25) {
    id = 'development';
    label = { ru: 'Разработка', en: 'Development' };
  } else {
    id = 'kickoff';
    label = { ru: 'Старт', en: 'Kickoff' };
  }
  const tone = v >= 50 ? 'blue' : v >= 25 ? 'gold' : 'red';
  return { id, tone, label, verified: v };
}

/**
 * @param {unknown} body
 * @returns {{ ok: true, priority: ReturnType<typeof normalizeProjectPriority> } | { ok: false, reason: string }}
 */
export function validateProjectPriorityPayload(body) {
  if (!body || typeof body !== 'object') return { ok: false, reason: 'invalid-payload' };
  const tier = body.tier;
  const rank = body.rank;
  if (tier == null && rank == null) return { ok: false, reason: 'missing-priority' };
  if (tier != null && typeof tier !== 'string') return { ok: false, reason: 'invalid-tier' };
  if (rank != null && rank !== '' && !Number.isFinite(Number(rank))) return { ok: false, reason: 'invalid-rank' };
  const priority =
    rank != null && rank !== '' && (tier == null || tier === '')
      ? normalizeProjectPriority(Number(rank))
      : normalizeProjectPriority({ tier, rank: rank != null && rank !== '' ? Number(rank) : undefined });
  return { ok: true, priority };
}

/**
 * @param {unknown} weight
 * @param {Record<string, number>} weights
 */
export function weightUnits(weight, weights = DEFAULT_WEIGHTS) {
  const w = String(weight ?? 'M').trim().toUpperCase();
  const n = weights[w];
  return Number.isFinite(n) && n > 0 ? n : weights.M ?? 2;
}

/**
 * @param {string} text
 * @returns {{ ok: true, value: unknown } | { ok: false, reason: string }}
 */
export function parseJsonDocument(text) {
  const raw = String(text ?? '').trim();
  if (!raw) return { ok: false, reason: 'empty' };
  try {
    return { ok: true, value: JSON.parse(raw) };
  } catch (e) {
    return { ok: false, reason: e?.message || 'invalid-json' };
  }
}

/**
 * @param {string} text
 * @returns {{ lines: unknown[], badLines: number }}
 */
export function parseJsonlDocument(text) {
  const lines = [];
  let badLines = 0;
  for (const line of String(text ?? '').split(/\r?\n/)) {
    const t = line.trim();
    if (!t) continue;
    try {
      lines.push(JSON.parse(t));
    } catch {
      badLines += 1;
    }
  }
  return { lines, badLines };
}

function isPlainRecord(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

/**
 * @param {unknown} doc
 * @returns {{ ok: true, moduleCount: number, visibleCount: number } | { ok: false, reason: string }}
 */
export function assertModularPlan(doc) {
  if (!isPlainRecord(doc)) return { ok: false, reason: 'modular-plan-missing' };
  const modules = Array.isArray(doc.modules) ? doc.modules : [];
  if (!modules.length) return { ok: false, reason: 'modular-plan-empty' };
  const visible = modules.filter((m) => m && !m.hidden);
  if (!visible.length) return { ok: false, reason: 'modular-plan-no-visible' };
  return { ok: true, moduleCount: modules.length, visibleCount: visible.length };
}

export function validateModulesDocument(doc) {
  if (!isPlainRecord(doc)) {
    return { ok: false, reason: 'modules-not-object' };
  }
  const groups = doc.groups;
  const modules = doc.modules;
  if (!Array.isArray(groups)) return { ok: false, reason: 'groups-missing' };
  if (!Array.isArray(modules)) return { ok: false, reason: 'modules-missing' };
  for (let i = 0; i < groups.length; i += 1) {
    if (!isPlainRecord(groups[i])) return { ok: false, reason: `groups[${i}]-invalid` };
  }
  for (let i = 0; i < modules.length; i += 1) {
    if (!isPlainRecord(modules[i])) return { ok: false, reason: `modules[${i}]-invalid` };
    const estReason = validateModuleEstimate(modules[i].estimate);
    if (estReason) return { ok: false, reason: `modules[${i}]-${estReason}` };
  }
  if (doc.weights !== undefined && doc.weights !== null) {
    if (!isPlainRecord(doc.weights)) return { ok: false, reason: 'weights-invalid' };
    for (const v of Object.values(doc.weights)) {
      const n = Number(v);
      if (!Number.isFinite(n) || n <= 0) return { ok: false, reason: 'weights-invalid' };
    }
  }
  return { ok: true, doc: /** @type {Record<string, unknown>} */ (doc) };
}

function isFiniteEstimateNumber(value) {
  return typeof value === 'number' && Number.isFinite(value);
}

/**
 * @param {unknown} estimate
 * @returns {string | null} reason fragment or null if ok / absent
 */
export function validateModuleEstimate(estimate) {
  if (estimate === undefined || estimate === null) return null;
  if (!isPlainRecord(estimate)) return 'estimate-not-object';
  if ('pct' in estimate && !isFiniteEstimateNumber(estimate.pct)) {
    return 'estimate-pct-invalid';
  }
  if ('written' in estimate && !isFiniteEstimateNumber(estimate.written)) {
    return 'estimate-written-invalid';
  }
  return null;
}

/**
 * @param {Record<string, unknown>} module
 * @param {Record<string, number>} weights
 */
export function moduleRowFromEstimate(module, weights) {
  const units = weightUnits(module.weight, weights);
  const est = module.estimate && typeof module.estimate === 'object' ? module.estimate : null;
  const hasEstimate = est && (Number.isFinite(Number(est.pct)) || Number.isFinite(Number(est.written)));
  const slices = Array.isArray(module.slices) ? module.slices : [];
  const docs = Array.isArray(module.docs) ? module.docs.map(String) : [];
  const sliceList = slices.map(String);
  if (!hasEstimate && slices.length === 0) {
    return {
      id: String(module.id ?? ''),
      title: String(module.title ?? module.id ?? ''),
      group: String(module.group ?? ''),
      weight: String(module.weight ?? 'M'),
      weightUnits: units,
      hidden: Boolean(module.hidden),
      slices: sliceList,
      docs,
      phase: module.phase ? String(module.phase) : '',
      dataState: 'no-data',
      verified: null,
      written: null,
      estimateOnly: false,
    };
  }
  const verified = hasEstimate && Number.isFinite(Number(est.pct)) ? Number(est.pct) : null;
  const written = hasEstimate && Number.isFinite(Number(est.written))
    ? Number(est.written)
    : verified;
  return {
    id: String(module.id ?? ''),
    title: String(module.title ?? module.id ?? ''),
    group: String(module.group ?? ''),
    weight: String(module.weight ?? 'M'),
    weightUnits: units,
    hidden: Boolean(module.hidden),
    slices: sliceList,
    docs,
    phase: module.phase ? String(module.phase) : '',
    dataState: hasEstimate ? 'estimate' : 'no-data',
    verified,
    written,
    estimateOnly: Boolean(hasEstimate && slices.length === 0),
  };
}

/**
 * @param {Array<ReturnType<typeof moduleRowFromEstimate>>} rows
 */
export function aggregateWeightedPercent(rows, field) {
  let sumW = 0;
  let sum = 0;
  for (const row of rows) {
    if (row.hidden) continue;
    const v = row[field];
    if (v == null || !Number.isFinite(v)) continue;
    sumW += row.weightUnits;
    sum += row.weightUnits * v;
  }
  if (sumW === 0) return null;
  return Math.round((sum / sumW) * 10) / 10;
}

/**
 * @param {Record<string, unknown>} modulesDoc
 */
export function buildPlanView(modulesDoc) {
  const weights =
    modulesDoc.weights && typeof modulesDoc.weights === 'object'
      ? { ...DEFAULT_WEIGHTS, ...modulesDoc.weights }
      : DEFAULT_WEIGHTS;
  const groups = (modulesDoc.groups || []).map((g) => ({
    id: String(g.id ?? ''),
    title: String(g.title ?? g.id ?? ''),
  }));
  const modules = (modulesDoc.modules || []).map((m) => moduleRowFromEstimate(m, weights));
  const visible = modules.filter((m) => !m.hidden);
  const byGroup = new Map(groups.map((g) => [g.id, { ...g, modules: [], verified: null, written: null }]));
  for (const m of modules) {
    const bucket = byGroup.get(m.group) || byGroup.get('') || null;
    if (bucket) bucket.modules.push(m);
  }
  for (const g of byGroup.values()) {
    g.verified = aggregateWeightedPercent(g.modules, 'verified');
    g.written = aggregateWeightedPercent(g.modules, 'written');
  }
  return {
    state: 'ok',
    project: String(modulesDoc.project ?? ''),
    title: String(modulesDoc.title ?? modulesDoc.project ?? ''),
    target: modulesDoc.target ?? null,
    baseline: modulesDoc.baseline ?? null,
    updated: modulesDoc.updated ?? null,
    hotFiles: Array.isArray(modulesDoc.hotFiles) ? modulesDoc.hotFiles.map(String) : [],
    groups: [...byGroup.values()],
    modules,
    totals: {
      verified: aggregateWeightedPercent(visible, 'verified'),
      written: aggregateWeightedPercent(visible, 'written'),
      moduleCount: visible.length,
      hiddenCount: modules.length - visible.length,
    },
    source: 'estimate',
  };
}

/**
 * @param {string} dispatchDir
 * @param {{ readFile?: (p: string) => string | null, exists?: (p: string) => boolean }} io
 */
export function loadPlanFromDispatchDir(dispatchDir, io = {}) {
  const readFile =
    io.readFile ||
    ((p) => {
      try {
        return fs.readFileSync(p, 'utf8');
      } catch {
        return null;
      }
    });
  const exists = io.exists || ((p) => fs.existsSync(p));

  const base = path.resolve(String(dispatchDir || ''));
  if (!base) return { state: 'no-data', reason: 'missing-dispatch-dir' };

  const modulesPath = path.join(base, 'modules.json');
  if (!exists(modulesPath)) return { state: 'no-data', reason: 'modules.json-missing' };

  const modulesText = readFile(modulesPath);
  if (modulesText == null) return { state: 'no-data', reason: 'modules.json-unreadable' };

  const parsed = parseJsonDocument(modulesText);
  if (!parsed.ok) return { state: 'no-data', reason: `modules.json: ${parsed.reason}` };

  const valid = validateModulesDocument(parsed.value);
  if (!valid.ok) return { state: 'no-data', reason: valid.reason };

  if (valid.doc.modules.length === 0) {
    return {
      state: 'ok',
      project: String(valid.doc.project ?? ''),
      title: String(valid.doc.title ?? ''),
      groups: [],
      modules: [],
      totals: { verified: null, written: null, moduleCount: 0, hiddenCount: 0 },
      source: 'estimate',
      note: 'empty-modules',
      changes: readSidecar(base, 'modules-changes.jsonl', readFile, exists),
      history: readSidecar(base, 'modules-history.jsonl', readFile, exists),
    };
  }

  try {
    const view = buildPlanView(valid.doc);
    view.changes = readSidecar(base, 'modules-changes.jsonl', readFile, exists);
    view.history = readSidecar(base, 'modules-history.jsonl', readFile, exists);
    return view;
  } catch {
    return { state: 'no-data', reason: 'plan-build-failed' };
  }
}

function readSidecar(base, name, readFile, exists) {
  const p = path.join(base, name);
  if (!exists(p)) return { present: false, lines: 0, badLines: 0 };
  const text = readFile(p);
  if (text == null) return { present: true, lines: 0, badLines: 0, unreadable: true };
  const { lines, badLines } = parseJsonlDocument(text);
  return { present: true, lines: lines.length, badLines };
}

/** @param {string | null | undefined} statusFile */
export function dispatchDirFromStatusFile(statusFile) {
  const f = String(statusFile ?? '').trim();
  if (!f) return null;
  return path.dirname(f);
}

/**
 * @param {string} projectKey
 * @param {Record<string, { statusFile?: string, name?: string }>} projects
 * @param {Parameters<typeof loadPlanFromDispatchDir>[1]} io
 */
export function planResponseForProject(projectKey, projects, io) {
  const key = String(projectKey ?? '').trim().toLowerCase();
  if (!key) return { state: 'no-data', reason: 'missing-project-param', httpStatus: 400 };
  const pr = projects?.[key];
  if (!pr) return { state: 'no-data', reason: 'unknown-project', httpStatus: 404 };
  const dispatchDir = dispatchDirFromStatusFile(pr.statusFile);
  if (!dispatchDir) return { state: 'no-data', reason: 'project-missing-status-file', httpStatus: 404 };
  const body = loadPlanFromDispatchDir(dispatchDir, io);
  return { ...body, key, name: pr.name || key, httpStatus: 200 };
}
