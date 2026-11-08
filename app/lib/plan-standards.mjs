/** Vabes adaptation: project standards, readiness merge, execution graphs (does not replace owner methodology). */

import fs from 'node:fs';
import path from 'node:path';
import {
  parseJsonDocument,
  parseJsonlDocument,
  assertModularPlan,
  priorityFromStatus,
  readinessPhaseFromVerified,
} from './plan-model.mjs';

/** @type {ReadonlyArray<{ id: string, label: { ru: string, en: string }, weight: number, paths?: string[], check?: string }>} */
export const VABES_GLOBAL_STANDARDS = Object.freeze([
  {
    id: 'portrait',
    weight: 2,
    label: { ru: 'Портрет в .business', en: 'Portrait in .business' },
    paths: ['.business/Паспорт проекта.md'],
  },
  {
    id: 'map',
    weight: 3,
    label: { ru: 'Карта modules.json', en: 'modules.json map' },
    check: 'modules-json',
  },
  {
    id: 'board',
    weight: 2,
    label: { ru: 'Доска BOARD', en: 'BOARD' },
    paths: ['BOARD.md', '.dispatch/BOARD.md'],
  },
  {
    id: 'wiki',
    weight: 1,
    label: { ru: 'Точка входа Obsidian', en: 'Obsidian entry' },
    paths: ['Obsidian/00 Главное/00 Карта исполнения vNext.md', 'Obsidian/00 Главное'],
  },
  {
    id: 'module-slices',
    weight: 2,
    label: { ru: 'Срезы у модулей', en: 'Module slices' },
    check: 'module-slices',
  },
  {
    id: 'modular-plan',
    weight: 3,
    label: { ru: 'Обязательная модульность', en: 'Mandatory modularity' },
    check: 'modular-plan',
  },
]);

/**
 * @param {unknown} modulesDoc
 * @returns {ReadonlyArray<typeof VABES_GLOBAL_STANDARDS[number]>}
 */
export function resolveStandardsItems(modulesDoc) {
  const custom = modulesDoc?.standards;
  if (custom && typeof custom === 'object' && Array.isArray(custom.items) && custom.items.length) {
    return custom.items
      .filter((it) => it && typeof it === 'object' && it.id)
      .map((it) => ({
        id: String(it.id),
        weight: Number.isFinite(Number(it.weight)) && Number(it.weight) > 0 ? Number(it.weight) : 1,
        label: {
          ru: String(it.label?.ru ?? it.label ?? it.id),
          en: String(it.label?.en ?? it.label ?? it.id),
        },
        paths: Array.isArray(it.paths) ? it.paths.map(String) : undefined,
        check: typeof it.check === 'string' ? it.check : undefined,
      }));
  }
  return VABES_GLOBAL_STANDARDS;
}

/**
 * @param {string} projectRoot
 * @param {Record<string, unknown>} modulesDoc
 * @param {{ exists?: (p: string) => boolean }} [io]
 */
export function evaluateStandards(projectRoot, modulesDoc, io = {}) {
  const exists =
    io.exists ||
    ((p) => {
      try {
        return fs.existsSync(p);
      } catch {
        return false;
      }
    });
  const root = path.resolve(String(projectRoot || ''));
  const items = resolveStandardsItems(modulesDoc);
  const results = items.map((item) => {
    let met = false;
    if (item.check === 'modules-json') {
      met = Array.isArray(modulesDoc?.modules) && modulesDoc.modules.length > 0;
    } else if (item.check === 'modular-plan') {
      const mod = assertModularPlan(modulesDoc);
      met = mod.ok;
    } else if (item.check === 'module-slices') {
      const visible = (modulesDoc?.modules || []).filter((m) => m && !m.hidden);
      met =
        visible.length > 0 &&
        visible.every(
          (m) =>
            (Array.isArray(m.slices) && m.slices.length > 0) ||
            (Array.isArray(m.docs) && m.docs.length > 0) ||
            (m.estimate && typeof m.estimate === 'object'),
        );
    } else if (item.paths?.length) {
      met = item.paths.some((rel) => exists(path.join(root, rel)));
    }
    return { id: item.id, weight: item.weight, met, label: item.label };
  });
  let sumW = 0;
  let sum = 0;
  for (const r of results) {
    sumW += r.weight;
    if (r.met) sum += r.weight;
  }
  const percent = sumW ? Math.round((sum / sumW) * 1000) / 10 : null;
  return {
    items: results,
    met: results.filter((r) => r.met).length,
    total: results.length,
    percent,
  };
}

/**
 * @param {string} dispatchDir
 * @param {{ readFile?: (p: string) => string | null, exists?: (p: string) => boolean }} [io]
 */
export function loadModulesHistoryPoints(dispatchDir, io = {}) {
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
  const p = path.join(path.resolve(dispatchDir), 'modules-history.jsonl');
  if (!exists(p)) return [];
  const text = readFile(p);
  if (text == null) return [];
  const { lines } = parseJsonlDocument(text);
  return lines
    .filter((row) => row && typeof row === 'object')
    .map((row) => {
      const at = String(row.at ?? row.date ?? '');
      const totals = row.totals && typeof row.totals === 'object' ? row.totals : {};
      const modules = Array.isArray(row.modules) ? row.modules : [];
      return {
        at,
        verified: totals.verified != null ? Number(totals.verified) : null,
        written: totals.written != null ? Number(totals.written) : null,
        moduleCount: totals.moduleCount != null ? Number(totals.moduleCount) : null,
        modules: modules.map((m) => ({
          id: String(m.id ?? ''),
          verified: m.verified != null ? Number(m.verified) : null,
          written: m.written != null ? Number(m.written) : null,
        })),
      };
    })
    .filter((pt) => pt.at);
}

/**
 * @param {ReturnType<typeof loadModulesHistoryPoints>} points
 */
export function buildProjectExecutionGraph(points) {
  if (!points.length) {
    return { state: 'no-data', points: [], caption: { ru: 'Нет снимков modules-history', en: 'No modules-history snapshots' } };
  }
  return {
    state: 'ok',
    points: points.map((pt) => ({
      at: pt.at,
      verified: pt.verified,
      written: pt.written,
      scope: pt.moduleCount,
    })),
    caption: {
      ru: 'Граф исполнения проекта: проверено и в main по дням',
      en: 'Project execution graph: verified and in main over time',
    },
  };
}

/**
 * @param {ReturnType<typeof loadModulesHistoryPoints>} points
 * @param {string[]} moduleIds
 */
export function buildModuleExecutionGraphs(points, moduleIds) {
  const ids = [...new Set(moduleIds.map((id) => String(id).trim()).filter(Boolean))];
  const out = {};
  for (const id of ids) {
    const series = points
      .map((pt) => {
        const hit = pt.modules.find((m) => m.id === id);
        if (!hit) return null;
        return { at: pt.at, verified: hit.verified, written: hit.written };
      })
      .filter(Boolean);
    out[id] = series.length
      ? { state: 'ok', points: series }
      : { state: 'no-data', points: [] };
  }
  return out;
}

/**
 * @param {Record<string, unknown>} planBody
 * @param {Record<string, unknown>} modulesDoc
 * @param {string} dispatchDir
 * @param {{ exists?: (p: string) => boolean, readFile?: (p: string) => string | null }} [io]
 */
/**
 * Portfolio fields from status.json (priority lives on the project, not in modules.json).
 * @param {Record<string, unknown>} planBody
 * @param {unknown} statusDoc
 */
export function enrichPlanWithProjectPriority(planBody, statusDoc) {
  const priority = priorityFromStatus(statusDoc);
  return { ...planBody, priority };
}

export function enrichPlanWithStandardsAndGraphs(planBody, modulesDoc, dispatchDir, io = {}) {
  const projectRoot = path.dirname(path.resolve(dispatchDir));
  const standards = evaluateStandards(projectRoot, modulesDoc, io);
  const historyPoints = loadModulesHistoryPoints(dispatchDir, io);
  const moduleIds = (modulesDoc.modules || []).map((m) => String(m.id ?? '')).filter(Boolean);
  const graphs = {
    project: buildProjectExecutionGraph(historyPoints),
    modules: buildModuleExecutionGraphs(historyPoints, moduleIds),
  };

  const totals = planBody.totals && typeof planBody.totals === 'object' ? planBody.totals : {};
  const evidenceVerified = totals.verified;
  const evidenceWritten = totals.written;
  let source = 'none';
  let verified = null;
  let written = null;
  if (
    planBody.state === 'ok' &&
    planBody.source === 'evidence' &&
    evidenceVerified != null &&
    Number.isFinite(Number(evidenceVerified))
  ) {
    source = 'evidence';
    verified = Number(evidenceVerified);
    written =
      evidenceWritten != null && Number.isFinite(Number(evidenceWritten))
        ? Number(evidenceWritten)
        : verified;
  } else if (planBody.state === 'ok' && evidenceVerified != null && Number.isFinite(Number(evidenceVerified))) {
    source = 'estimate';
    verified = Number(evidenceVerified);
    written =
      evidenceWritten != null && Number.isFinite(Number(evidenceWritten))
        ? Number(evidenceWritten)
        : verified;
  } else if (standards.percent != null) {
    source = 'standards';
    verified = standards.percent;
    written = null;
  }

  const modular = assertModularPlan(modulesDoc);
  return {
    ...planBody,
    modular: modular.ok
      ? { ok: true, moduleCount: modular.moduleCount, visibleCount: modular.visibleCount }
      : { ok: false, reason: modular.reason },
    standards: {
      inherit: modulesDoc.standards?.inherit ?? 'vabes:global',
      items: standards.items,
      met: standards.met,
      total: standards.total,
      percent: standards.percent,
    },
    readiness: {
      source,
      verified,
      written,
      ...(() => {
        const phase = readinessPhaseFromVerified(verified);
        return { phase: phase.id, phaseTone: phase.tone, phaseLabel: phase.label };
      })(),
      standardsPercent: standards.percent,
      standardsMet: standards.met,
      standardsTotal: standards.total,
    },
    graphs,
  };
}
