import fs from 'node:fs';
import path from 'node:path';
import {
  dispatchDirFromStatusFile,
  loadPlanFromDispatchDir,
  parseJsonDocument,
  validateModulesDocument,
  buildPlanView,
} from './plan-model.mjs';
import { applyEvidenceToPlanView, buildSliceLevelIndex } from './plan-evidence.mjs';

/**
 * @param {{ statusFile?: string, boardFile?: string, mapDocs?: string[] }} pr
 */
export function resolveBoardFileForProject(pr) {
  if (!pr) return null;
  if (pr.boardFile) return String(pr.boardFile);
  for (const doc of pr.mapDocs || []) {
    const p = String(doc ?? '');
    const base = path.basename(p).toLowerCase();
    if (base === 'board.md' || base.includes('board')) return p;
  }
  const statusFile = String(pr.statusFile ?? '').trim();
  if (!statusFile) return null;
  const dispatchDir = path.dirname(statusFile);
  const sibling = path.join(dispatchDir, 'BOARD.md');
  if (fs.existsSync(sibling)) return sibling;
  const parent = path.join(dispatchDir, '..', 'BOARD.md');
  if (fs.existsSync(parent)) return parent;
  return null;
}

/**
 * @param {{ statusFile?: string, ownerAnswersFile?: string }} pr
 */
export function resolveOwnerAnswersFileForProject(pr) {
  if (!pr) return null;
  if (pr.ownerAnswersFile) return String(pr.ownerAnswersFile);
  const statusFile = String(pr.statusFile ?? '').trim();
  if (!statusFile) return null;
  return path.join(path.dirname(statusFile), 'OWNER-ANSWERS.md');
}

/**
 * @param {Record<string, unknown>} planBody
 * @param {string} dispatchDir
 * @param {string | null} boardPath
 * @param {string | null} ownerPath
 * @param {Parameters<typeof loadPlanFromDispatchDir>[1]} io
 */
export function mergePlanEvidenceIntoResponse(planBody, dispatchDir, boardPath, ownerPath, io = {}) {
  if (planBody.state !== 'ok') return planBody;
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

  const modulesPath = path.join(dispatchDir, 'modules.json');
  if (!exists(modulesPath)) return planBody;
  const modulesText = readFile(modulesPath);
  if (modulesText == null) return planBody;
  const parsed = parseJsonDocument(modulesText);
  if (!parsed.ok) return planBody;
  const valid = validateModulesDocument(parsed.value);
  if (!valid.ok) return planBody;

  const board = boardPath && exists(boardPath) ? boardPath : '';
  const owner = ownerPath && exists(ownerPath) ? ownerPath : '';
  if (!board && !owner) return planBody;

  const sliceLevels = buildSliceLevelIndex(board, owner, io);
  const estimateView = buildPlanView(valid.doc);
  return applyEvidenceToPlanView(
    { ...planBody, groups: estimateView.groups, modules: estimateView.modules },
    valid.doc,
    sliceLevels,
  );
}

/**
 * @param {string} projectKey
 * @param {Record<string, { statusFile?: string, name?: string, boardFile?: string, mapDocs?: string[], ownerAnswersFile?: string }>} projects
 * @param {Parameters<typeof loadPlanFromDispatchDir>[1]} [io]
 */
export function planResponseForProjectWithEvidence(projectKey, projects, io = {}) {
  const key = String(projectKey ?? '').trim().toLowerCase();
  if (!key) return { state: 'no-data', reason: 'missing-project-param', httpStatus: 400 };
  const pr = projects?.[key];
  if (!pr) return { state: 'no-data', reason: 'unknown-project', httpStatus: 404 };
  const dispatchDir = dispatchDirFromStatusFile(pr.statusFile);
  if (!dispatchDir) return { state: 'no-data', reason: 'project-missing-status-file', httpStatus: 404 };

  const body = loadPlanFromDispatchDir(dispatchDir, io);
  const enriched = mergePlanEvidenceIntoResponse(
    body,
    dispatchDir,
    resolveBoardFileForProject(pr),
    resolveOwnerAnswersFileForProject(pr),
    io,
  );
  return {
    ...enriched,
    key,
    name: pr.name || key,
    mapDocs: Array.isArray(pr.mapDocs) ? pr.mapDocs : [],
    hotFiles: Array.isArray(enriched.hotFiles) ? enriched.hotFiles.map(String) : [],
    httpStatus: 200,
  };
}

/** GET /api/plan?project= — token-checked in monitor.mjs */
export function handlePlanApiGet(projectKey, projects, io = {}) {
  const out = planResponseForProjectWithEvidence(projectKey, projects, io);
  const status = out.httpStatus ?? (out.state === 'ok' ? 200 : 200);
  const { httpStatus, ...body } = out;
  return { status, body };
}
