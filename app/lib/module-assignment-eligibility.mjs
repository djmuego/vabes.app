import path from 'node:path';

const STATE_RANK = Object.freeze({ planned: 0, ready: 1, done: 2, reviewed: 3, accepted: 4 });
const RELEASED_ASSIGNMENT_STATES = new Set(['done', 'released', 'cancelled']);

function idOf(value) {
  return String(value ?? '').trim();
}

function canonicalFile(root, file) {
  const raw = idOf(file);
  if (!raw || /[*?\[\]]/.test(raw)) return null;
  const base = path.win32.resolve(String(root));
  const absolute = path.win32.resolve(base, raw.replace(/\//g, '\\'));
  const relative = path.win32.relative(base, absolute);
  if (!relative || relative === '..' || relative.startsWith(`..${path.win32.sep}`) || path.win32.isAbsolute(relative)) return null;
  return relative.toLowerCase();
}

/**
 * Validate a proposed bounded module assignment without claiming files or starting a worker.
 * Dependencies may refer to other modules in the same project; only the selected
 * slices are counted as primary work for the proposed assignment.
 *
 * @param {{projectKey:string, projectRoot:string, moduleId:string, scopeRevision:string,
 *   sliceIds:string[], slices:Array<Record<string,unknown>>, modules:Array<Record<string,unknown>>,
 *   cycleId:string, cycles:Array<Record<string,unknown>>, activeAssignments?:Array<Record<string,unknown>>}} input
 */
export function evaluateModuleAssignmentEligibility(input = {}) {
  const reasons = [];
  const add = (code, detail = {}) => reasons.push({ code, ...detail });
  const projectKey = idOf(input.projectKey);
  const projectRoot = idOf(input.projectRoot);
  const moduleId = idOf(input.moduleId);
  const scopeRevision = idOf(input.scopeRevision);
  const cycleId = idOf(input.cycleId);
  const requested = Array.isArray(input.sliceIds) ? input.sliceIds.map(idOf) : [];
  if (!projectKey) add('missing-project');
  if (!projectRoot || !path.win32.isAbsolute(projectRoot)) add('invalid-project-root');
  if (!moduleId) add('missing-module');
  if (!scopeRevision) add('missing-scope-revision');
  if (!requested.length) add('missing-slices');
  if (requested.some((id) => !id) || new Set(requested).size !== requested.length) add('duplicate-or-empty-slice');

  const modules = Array.isArray(input.modules) ? input.modules : [];
  if (moduleId && !modules.some((m) => idOf(m?.id) === moduleId && idOf(m?.projectKey) === projectKey)) {
    add('unknown-module', { moduleId });
  }

  const catalog = new Map();
  for (const slice of Array.isArray(input.slices) ? input.slices : []) {
    const id = idOf(slice?.id);
    if (!id) continue;
    if (catalog.has(id)) add('duplicate-catalog-slice', { sliceId: id });
    else catalog.set(id, slice);
  }
  const selected = [];
  for (const id of requested) {
    const slice = catalog.get(id);
    if (!slice) { add('unknown-slice', { sliceId: id }); continue; }
    if (idOf(slice.projectKey) !== projectKey) add('slice-project-mismatch', { sliceId: id });
    if (idOf(slice.primaryModuleId) !== moduleId) add('slice-module-mismatch', { sliceId: id });
    if (idOf(slice.state).toLowerCase() !== 'ready') add('slice-not-ready', { sliceId: id });
    if (!Array.isArray(slice.acceptanceChecks) || !slice.acceptanceChecks.some((check) => idOf(check))) {
      add('missing-acceptance-checks', { sliceId: id });
    }
    selected.push(slice);
  }

  const visiting = new Set();
  const visited = new Set();
  const checkDependencies = (slice) => {
    const sliceId = idOf(slice.id);
    if (visiting.has(sliceId)) { add('dependency-cycle', { sliceId }); return; }
    if (visited.has(sliceId)) return;
    visiting.add(sliceId);
    for (const dependency of Array.isArray(slice.dependencies) ? slice.dependencies : []) {
      const depId = idOf(dependency?.id);
      const requiredState = idOf(dependency?.requiredState).toLowerCase();
      const target = catalog.get(depId);
      if (!target) { add('dangling-dependency', { sliceId, dependencyId: depId }); continue; }
      if (idOf(target.projectKey) !== projectKey) add('cross-project-dependency', { sliceId, dependencyId: depId });
      if (!Object.hasOwn(STATE_RANK, requiredState)) {
        add('invalid-required-state', { sliceId, dependencyId: depId });
      } else if (!Object.hasOwn(STATE_RANK, idOf(target.state).toLowerCase()) ||
        STATE_RANK[idOf(target.state).toLowerCase()] < STATE_RANK[requiredState]) {
        add('dependency-not-ready', { sliceId, dependencyId: depId, requiredState });
      }
      checkDependencies(target);
    }
    visiting.delete(sliceId);
    visited.add(sliceId);
  };
  for (const slice of selected) checkDependencies(slice);

  const cycles = Array.isArray(input.cycles) ? input.cycles : [];
  const cycle = cycleId && cycles.find((entry) => idOf(entry?.id) === cycleId && idOf(entry?.projectKey) === projectKey);
  if (!cycle) add('unknown-executor-cycle', { cycleId });
  else if (cycle.available === false || cycle.busy === true || cycle.hold === true ||
    ['off', 'down', 'stopped'].includes(idOf(cycle.power).toLowerCase())) {
    add('executor-unavailable', { cycleId });
  }

  const proposedFiles = new Set();
  for (const slice of selected) {
    const sliceId = idOf(slice.id);
    const files = Array.isArray(slice.permittedFiles) ? slice.permittedFiles : [];
    if (!files.length) add('missing-file-scope', { sliceId });
    for (const file of files) {
      const canonical = projectRoot ? canonicalFile(projectRoot, file) : null;
      if (!canonical) add('invalid-permitted-file', { sliceId, file: String(file) });
      else proposedFiles.add(canonical);
    }
  }
  for (const assignment of Array.isArray(input.activeAssignments) ? input.activeAssignments : []) {
    if (idOf(assignment?.projectKey) !== projectKey ||
      RELEASED_ASSIGNMENT_STATES.has(idOf(assignment?.state).toLowerCase())) continue;
    const assignmentId = idOf(assignment.id);
    if (idOf(assignment.cycleId) === cycleId) add('executor-already-assigned', { cycleId, assignmentId });
    for (const file of Array.isArray(assignment.permittedFiles) ? assignment.permittedFiles : []) {
      const canonical = projectRoot ? canonicalFile(projectRoot, file) : null;
      if (!canonical) { add('unverifiable-existing-file-scope', { assignmentId }); continue; }
      if (proposedFiles.has(canonical)) add('file-ownership-conflict', { assignmentId, file: canonical });
    }
  }
  return { eligible: reasons.length === 0, reasons, sliceIds: requested, permittedFiles: [...proposedFiles] };
}
