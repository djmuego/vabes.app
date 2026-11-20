/** W143 PLAN-2: slice levels from BOARD / releases / owner answers; scope + daily snapshot. */

import fs from 'node:fs';
import { moduleRowFromEstimate } from './plan-model.mjs';

export const SLICE_LEVEL = Object.freeze({
  plan: 0,
  claimed: 10,
  ready: 25,
  doneRelease: 50,
  probePass: 75,
  ownerAccepted: 100,
});

/**
 * @param {string} raw
 */
export function normalizeTaskId(raw) {
  return String(raw ?? '')
    .trim()
    .replace(/^cursor\//i, '')
    .replace(/^codex\//i, '')
    .replace(/^sonnet\//i, '')
    .toUpperCase();
}

/**
 * @param {string} line
 * @returns {string | null}
 */
export function extractBoardTaskId(line) {
  const s = String(line ?? '');
  if (/^\s*[-*]?\s*DONE\s+RELEASE-rc\d+/i.test(s)) return null;
  let m = s.match(/\bREADY FOR REVIEW\s+(?:cursor|codex|sonnet)\/([^\s]+)/i);
  if (m) return normalizeTaskId(m[1]);
  m = s.match(/\bDONE(?:\s+RELEASE)?\s+(?:\w+\s+)*([A-Z][A-Z0-9-]+)/);
  if (m) return normalizeTaskId(m[1]);
  m = s.match(/\bCLAIM\s+(?:\w+\s+)+([A-Z][A-Z0-9-]+)/);
  if (m) return normalizeTaskId(m[1]);
  m = s.match(/\bBLOCKED\s+([A-Z][A-Z0-9-]+)/i);
  if (m) return normalizeTaskId(m[1]);
  m = s.match(/\bVERDICT:\s+\w+\s+(?:cursor|codex|sonnet)\/[^\s]+\s+([A-Z][A-Z0-9-]+)/i);
  if (m) return normalizeTaskId(m[1]);
  return null;
}

function rcReleaseTaskIds(line) {
  const receipt = String(line ?? '').match(/^\s*[-*]?\s*DONE\s+RELEASE-rc\d+\s+(.+)$/i);
  if (!receipt || /\bBLOCKED\b|merge not started|main unchanged/i.test(receipt[1])) return [];
  const header = receipt[1].split(/[«(]/, 1)[0];
  const providerTask = header.match(/\b(?:cursor|codex|sonnet)\/([a-z][a-z0-9-]+)/i);
  const explicit = providerTask ? [normalizeTaskId(providerTask[1])] : [];
  const taskTokens = (text) => {
    const tokens = text.match(/\b[A-Z][A-Z0-9]*-[A-Z0-9]+(?:\/[A-Z0-9]+)*\b/g) || [];
    return tokens.flatMap((token) => {
      const [first, ...suffixes] = token.split('/');
      const prefix = first.slice(0, first.lastIndexOf('-') + 1);
      return [first, ...suffixes.map((suffix) => prefix + suffix)];
    });
  };
  explicit.push(...taskTokens(header));
  if (!explicit.length) {
    const batch = receipt[1].match(/\bbatch merge\s+([^;)]+)/i);
    if (batch) explicit.push(...taskTokens(batch[1]));
  }
  if (!explicit.length) {
    const report = receipt[1].match(/\bRelease\s+rc\d+\s+([^»]+)»/i);
    if (report) explicit.push(...taskTokens(report[1]));
  }
  return [...new Set(explicit.map(normalizeTaskId))];
}

/**
 * @param {string} line
 * @returns {number | null}
 */
export function boardLineLevel(line) {
  const event = String(line ?? '')
    .trim()
    .replace(/^[-*]\s*/, '')
    .replace(/^\d{4}-\d{2}-\d{2}T\S+\s+/, '')
    .replace(/^\d{4}-\d{2}-\d{2}\s+\d{2}:\d{2}(?::\d{2})?\s+/, '')
    .toUpperCase();
  if (/^(?:POST[- ]RC\b.*\bPASS\b|PROBE\s+PASS\b)/.test(event)) return SLICE_LEVEL.probePass;
  if (/^DONE\s+RELEASE(?:\s+|[- ]RC\d+\s+)/.test(event)) {
    return /\bBLOCKED\b|MERGE NOT STARTED|MAIN UNCHANGED/.test(event)
      ? null
      : SLICE_LEVEL.doneRelease;
  }
  if (/^READY FOR REVIEW\b/.test(event)) return SLICE_LEVEL.ready;
  if (/^CLAIM\b/.test(event) && !/^CLAIM RELEASE\b/.test(event)) return SLICE_LEVEL.claimed;
  return null;
}

/**
 * @param {string} text
 * @returns {Map<string, number>}
 */
export function sliceLevelsFromBoard(text) {
  const levels = new Map();
  for (const line of String(text ?? '').split(/\r?\n/)) {
    const level = boardLineLevel(line);
    if (level == null) continue;
    const rcIds = rcReleaseTaskIds(line);
    const ids = /^\s*[-*]?\s*DONE\s+RELEASE-rc\d+/i.test(line)
      ? rcIds
      : [extractBoardTaskId(line)];
    for (const id of ids) {
      if (!id) continue;
      const prev = levels.get(id) ?? SLICE_LEVEL.plan;
      if (level > prev) levels.set(id, level);
    }
  }
  return levels;
}

const OWNER_ACCEPTANCE_REJECT =
  /(?:не\s*принят|непринят|not\s+accepted|rejected|отклон)/i;

/**
 * @param {string} line
 * @returns {boolean}
 */
export function lineQualifiesAsOwnerAccepted(line) {
  const s = String(line ?? '');
  if (OWNER_ACCEPTANCE_REJECT.test(s)) return false;
  const fields = s.split('·').map((field) => field.trim());
  const ownerAt = fields.findIndex((field) => /^(?:ОТВЕТ ВЛАДЕЛЬЦА|OWNER ANSWER)$/i.test(field));
  if (ownerAt < 0 || !fields[ownerAt + 1]) return false;
  const decision = fields.slice(ownerAt + 2).join(' · ').trim();
  return /^(?:GO\s*:\s*)?(?:принято(?:\s+владельцем)?|owner accepted|accepted)[.!]?(?:\s*(?:Evidence|Доказательства)\s*:.*)?$/i.test(decision);
}

/**
 * @param {string} text
 * @returns {Map<string, number>}
 */
export function sliceLevelsFromOwnerAnswers(text) {
  const levels = new Map();
  for (const line of String(text ?? '').split(/\r?\n/)) {
    if (!lineQualifiesAsOwnerAccepted(line)) continue;
    const id = extractBoardTaskId(line) || extractOwnerAnswerTaskId(line);
    if (!id) continue;
    levels.set(id, SLICE_LEVEL.ownerAccepted);
  }
  return levels;
}

function extractOwnerAnswerTaskId(line) {
  const m = String(line).match(/·\s*([A-Z][A-Z0-9-]+)\s*·/);
  return m ? normalizeTaskId(m[1]) : null;
}

/**
 * @param {string} sliceId
 * @param {string} prefix
 */
export function sliceMatchesPrefix(sliceId, prefix) {
  const s = normalizeTaskId(sliceId);
  const p = String(prefix ?? '').trim().toUpperCase();
  if (!p) return false;
  if (p.endsWith('-')) return s.startsWith(p) || s === p.slice(0, -1);
  return s === p || s.startsWith(`${p}-`);
}

/**
 * @param {string[]} prefixes
 * @param {Map<string, number>} sliceLevels
 */
export function moduleLevelFromPrefixes(prefixes, sliceLevels) {
  const matches = [];
  for (const [sliceId, level] of sliceLevels) {
    for (const p of prefixes || []) {
      if (!sliceMatchesPrefix(sliceId, p)) continue;
      matches.push({ sliceId, level });
      break;
    }
  }
  if (!matches.length) {
    return { verified: null, written: null, matched: false, matches: [] };
  }
  const verified = Math.max(...matches.map((m) => m.level));
  const inMain = matches.filter((m) => m.level >= SLICE_LEVEL.doneRelease).length;
  const written = Math.round((inMain / matches.length) * 100);
  return { verified, written, matched: true, matches };
}

/**
 * @param {string} line
 * @returns {string[]}
 */
export function parsePlanReadySliceCodes(line) {
  const s = String(line ?? '');
  if (!/\bPLAN READY\b/i.test(s)) return [];
  const tail = s.replace(/^-[^P]*PLAN READY\s+/i, '').split(/[·—]/)[0];
  return tail
    .split(/\s+/)
    .map((t) => normalizeTaskId(t))
    .filter((t) => t.length > 1 && /[A-Z]/.test(t));
}

/**
 * @param {unknown} doc
 */
export function moduleSlicePrefixSet(doc) {
  const set = new Set();
  for (const m of doc?.modules || []) {
    for (const p of m.slices || []) set.add(String(p).toUpperCase());
  }
  return set;
}

/**
 * @param {unknown} prev
 * @param {unknown} next
 */
export function diffModuleSlicePrefixes(prev, next) {
  const before = moduleSlicePrefixSet(prev);
  const after = moduleSlicePrefixSet(next);
  const added = [...after].filter((p) => !before.has(p));
  const removed = [...before].filter((p) => !after.has(p));
  return { added, removed, changed: added.length > 0 || removed.length > 0 };
}

/**
 * @param {string} boardText
 * @param {unknown} modulesDoc
 * @param {unknown | null} previousModulesDoc
 * @param {unknown[]} changeLines parsed jsonl
 */
export function detectScopeGrowthEvents(boardText, modulesDoc, previousModulesDoc, changeLines = []) {
  const events = [];
  for (const line of String(boardText ?? '').split(/\r?\n/)) {
    if (!/\bPLAN READY\b/i.test(line)) continue;
    const slices = parsePlanReadySliceCodes(line);
    const hasReason = /(?:—|·).{3,}/.test(line) && !/PLAN READY\s+[A-Z0-9-]+\s*$/i.test(line.trim());
    events.push({
      kind: 'plan-ready',
      slices,
      noReason: !hasReason && slices.length > 0,
      raw: line.trim(),
    });
  }
  if (previousModulesDoc && modulesDoc) {
    const diff = diffModuleSlicePrefixes(previousModulesDoc, modulesDoc);
    if (diff.changed) {
      const lastChange = changeLines[changeLines.length - 1];
      const hasReason = Boolean(lastChange?.reason || lastChange?.ref);
      events.push({
        kind: 'modules-json-diff',
        added: diff.added,
        removed: diff.removed,
        noReason: !hasReason,
      });
    }
  }
  return events;
}

/**
 * @param {{ project: string, date: string, totals: Record<string, unknown>, modules: unknown[] }} input
 */
export function formatDailySnapshotRecord(input) {
  return JSON.stringify({
    at: input.date,
    project: input.project,
    totals: input.totals,
    modules: input.modules,
    by: 'board',
  });
}

/**
 * @param {Map<string, number>} a
 * @param {Map<string, number>} b
 */
export function mergeSliceLevelMaps(a, b) {
  const out = new Map(a);
  for (const [k, v] of b) {
    out.set(k, Math.max(out.get(k) ?? SLICE_LEVEL.plan, v));
  }
  return out;
}

/**
 * @param {Record<string, unknown>} planView
 * @param {Record<string, unknown>} modulesDoc
 * @param {Map<string, number>} sliceLevels
 */
export function applyEvidenceToPlanView(planView, modulesDoc, sliceLevels) {
  const weights =
    modulesDoc.weights && typeof modulesDoc.weights === 'object'
      ? modulesDoc.weights
      : { S: 1, M: 2, L: 3 };
  const modules = (modulesDoc.modules || []).map((mod) => {
    const row = moduleRowFromEstimate(mod, weights);
    const { verified, written, matched, matches } = moduleLevelFromPrefixes(row.slices, sliceLevels);
    return {
      ...row,
      verified: matched ? verified : null,
      written: matched ? written : null,
      dataState: matched ? 'evidence' : row.slices.length ? 'no-data' : 'estimate',
      sliceEvidence: matches,
    };
  });
  const evidenceByModule = new Map(modules.map((mod) => [mod.id, mod.sliceEvidence]));
  const groups = (planView.groups || []).map((group) => ({
    ...group,
    modules: (group.modules || []).map((mod) => ({
      ...mod,
      sliceEvidence: evidenceByModule.get(mod.id) ?? [],
    })),
  }));
  const visible = modules.filter((m) => !m.hidden);
  const agg = (field) => aggregateWeighted(visible, field);
  return {
    ...planView,
    source: 'evidence',
    modules,
    groups,
    totals: {
      verified: agg('verified'),
      written: agg('written'),
      moduleCount: visible.length,
      hiddenCount: modules.length - visible.length,
    },
  };
}

function aggregateWeighted(rows, field) {
  let sumW = 0;
  let sum = 0;
  for (const row of rows) {
    const v = row[field];
    if (v == null || !Number.isFinite(v)) continue;
    sumW += row.weightUnits;
    sum += row.weightUnits * v;
  }
  if (sumW === 0) return null;
  return Math.round((sum / sumW) * 10) / 10;
}

/**
 * @param {{ readFile?: (p:string)=>string|null, stat?: (p:string)=>{mtimeMs:number}|null }} [io]
 */
export function createBoardEvidenceCache(io = {}) {
  const readFile =
    io.readFile ||
    ((p) => {
      try {
        return fs.readFileSync(p, 'utf8');
      } catch {
        return null;
      }
    });
  const stat =
    io.stat ||
    ((p) => {
      try {
        return fs.statSync(p);
      } catch {
        return null;
      }
    });
  let cachedPath = '';
  let cachedMtime = -1;
  let cachedLevels = new Map();

  return {
    sliceLevelsForBoardFile(boardPath) {
      const p = String(boardPath ?? '');
      const st = stat(p);
      const mtime = st?.mtimeMs ?? 0;
      if (p === cachedPath && mtime === cachedMtime) return cachedLevels;
      const text = readFile(p);
      if (text == null) return new Map();
      cachedPath = p;
      cachedMtime = mtime;
      cachedLevels = sliceLevelsFromBoard(text);
      return cachedLevels;
    },
    reset() {
      cachedPath = '';
      cachedMtime = -1;
      cachedLevels = new Map();
    },
  };
}

/**
 * @param {string} boardPath
 * @param {string} ownerAnswersPath
 * @param {{ readFile?: (p:string)=>string|null, stat?: (p:string)=>{mtimeMs:number}|null }} [io]
 */
export function buildSliceLevelIndex(boardPath, ownerAnswersPath, io = {}) {
  const cache = createBoardEvidenceCache(io);
  const readFile =
    io.readFile ||
    ((p) => {
      try {
        return fs.readFileSync(p, 'utf8');
      } catch {
        return null;
      }
    });
  const boardLevels = cache.sliceLevelsForBoardFile(boardPath);
  const ownerText = readFile(ownerAnswersPath);
  const ownerLevels =
    ownerText == null ? new Map() : sliceLevelsFromOwnerAnswers(ownerText);
  return mergeSliceLevelMaps(boardLevels, ownerLevels);
}
