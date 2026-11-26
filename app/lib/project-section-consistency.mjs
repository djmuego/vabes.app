// T-16 (Grok, 21.11): one source of truth for the Projects section (Обзор / Работа / Приёмка).
// Pure helpers, no I/O. Wiring into app/monitor.mjs and app/index.html is lane D's call
// (see INTEGRATION REQUEST in docs/audit-2026-11-11/evidence/grok-projects-section-audit-1121.ru.md).

/** Windows-friendly folder identity: case-insensitive, slashes unified, no trailing slash. */
export function folderIdentity(dir) {
  if (typeof dir !== 'string' || !dir.trim()) return '';
  return dir.trim().replace(/\//g, '\\').replace(/\\+$/, '').toLocaleLowerCase('en-US');
}

/**
 * The registry (projects.json) may list a cycle whose folder is already a legacy lane in
 * lanes.json (live 21.11: №1000/1001/1002 = №17/18/16). Such a pair is ONE loop process.
 * The first occurrence wins (legacy lanes come first in cfg.lanes), the rest are "shadowed".
 * @template {{ n: number, dir?: string, folder?: string }} L
 * @param {L[]} lanes
 * @returns {{ unique: L[], shadowed: Array<{ n: number, sameAs: number, dir: string }> }}
 */
export function dedupeLanesByFolder(lanes) {
  const seen = new Map();
  const unique = [];
  const shadowed = [];
  for (const lane of Array.isArray(lanes) ? lanes : []) {
    if (!lane || typeof lane !== 'object') continue;
    const id = folderIdentity(lane.dir ?? lane.folder);
    if (id && seen.has(id)) { shadowed.push({ n: lane.n, sameAs: seen.get(id), dir: lane.dir ?? lane.folder }); continue; }
    if (id) seen.set(id, lane.n);
    unique.push(lane);
  }
  return { unique, shadowed };
}

/**
 * Same colours as monitor.mjs lamp(), but over unique loops only.
 * @param {Array<{ power?: string, state?: string }>} lanes already deduped
 */
export function projectPowerLamp(lanes) {
  const ls = Array.isArray(lanes) ? lanes.filter(Boolean) : [];
  if (!ls.length) return { lamp: 'gray', on: 0, total: 0 };
  const on = ls.filter((l) => l.power === 'on' || l.power === 'stopping').length;
  let lamp = 'amber';
  if (ls.some((l) => l.power === 'down' || l.state === 'stuck')) lamp = 'red';
  else if (ls.every((l) => l.power === 'on')) lamp = 'green';
  else if (ls.every((l) => l.power === 'off' || l.power === 'hold')) lamp = 'gray';
  return { lamp, on, total: ls.length };
}

/**
 * monitor.mjs:278 sets inIteration = !!open even when the process is dead, so a crashed loop
 * shows "stopped" and "iteration in progress" at once (live: Vabes Codex №17, iterMin 1141).
 * @param {{ inIteration?: boolean, procAlive?: boolean, iterMin?: number | null }} lane
 */
export function laneIterationTruth(lane) {
  const open = lane?.inIteration === true;
  const alive = lane?.procAlive === true;
  return {
    inIteration: open && alive,
    interrupted: open && !alive,
    iterMin: open && alive ? (Number.isFinite(lane.iterMin) ? lane.iterMin : null) : null,
    interruptedForMin: open && !alive && Number.isFinite(lane.iterMin) ? lane.iterMin : null,
  };
}

const BUSY_WORDS = /(^|\s)(в работе|работает|делает|доделывает|выполняет|in progress|working on)(\s|:|$)/i;
const WAITING_WORDS = /(ждёт|ждет|нет задач|спит|waiting|idle)/i;

/**
 * status.json "waiting" is written by the project architect and can lag behind the loop.
 * Mark it stale when it contradicts the live lane state, so the UI can show the lane note first.
 * @param {string} text  status.waiting[letter]
 * @param {{ state?: string, power?: string, procAlive?: boolean, note?: string }} lane
 * @param {{ statusAgeMin?: number | null, laneLogAgeMin?: number | null }} [ages]
 * @returns {{ text: string, stale: boolean, reason: string | null }}
 */
export function waitingTextFreshness(text, lane, ages = {}) {
  const t = typeof text === 'string' ? text.trim() : '';
  if (!t) return { text: '', stale: false, reason: null };
  const state = lane?.state || '';
  // HOLD / switched-off-by-button lanes are intentionally idle; only a crashed loop (power 'down') contradicts "waiting".
  const dead = lane?.power === 'down' || (lane?.procAlive === false && !['hold', 'off'].includes(lane?.power));
  if (BUSY_WORDS.test(t) && state !== 'working' && state !== 'stuck') return { text: t, stale: true, reason: 'says-busy-but-lane-not-working' };
  if (dead && WAITING_WORDS.test(t)) return { text: t, stale: true, reason: 'says-waiting-but-process-down' };
  const sAge = Number(ages.statusAgeMin);
  const lAge = Number(ages.laneLogAgeMin);
  if (Number.isFinite(sAge) && Number.isFinite(lAge) && sAge > lAge + 60) return { text: t, stale: true, reason: 'status-older-than-lane-log' };
  return { text: t, stale: false, reason: null };
}

/**
 * Overview "open agent controls" suggestion: index.html renderProjectNextActionsBlock only counts
 * power === 'off', so crashed loops (power 'down') never trigger it.
 * @param {Array<{ power?: string, state?: string }>} lanes
 */
export function allProjectCyclesStopped(lanes) {
  const ls = Array.isArray(lanes) ? lanes.filter(Boolean) : [];
  return ls.length > 0 && ls.every((l) => ['off', 'down', 'hold'].includes(l.power) && ['stopped', 'hold'].includes(l.state));
}

/**
 * Plan > «Объём и сроки» sums module.slices / module.docs (catalog links) and labels them
 * «Срезы» / «Документы»; Приёмка > «Уровни» counts readiness levels. Give each number a name
 * that says what it counts so the two screens stop looking contradictory.
 * @param {{ modules?: Array<{ hidden?: boolean, slices?: unknown[], docs?: unknown[] }> }} plan
 */
export function planScopeCounters(plan) {
  const modules = Array.isArray(plan?.modules) ? plan.modules.filter((m) => m && !m.hidden) : [];
  let sliceLinks = 0;
  let docLinks = 0;
  for (const m of modules) {
    if (Array.isArray(m.slices)) sliceLinks += m.slices.length;
    if (Array.isArray(m.docs)) docLinks += m.docs.length;
  }
  return {
    modules: modules.length,
    sliceLinks,
    docLinks,
    labels: {
      ru: { sliceLinks: 'Ссылки на срезы в каталоге', docLinks: 'Ссылки на документы в каталоге' },
      en: { sliceLinks: 'Slice links in catalog', docLinks: 'Document links in catalog' },
    },
  };
}

/**
 * One reconciled view of a project's loops for Обзор / Работа / Приёмка.
 * @param {Array<Record<string, any>>} lanes   /api/status lanes for one project (or all)
 * @param {{ waiting?: Record<string, string>, statusAgeMin?: number | null }} [project]
 */
export function reconcileProjectLanes(lanes, project = {}) {
  const { unique, shadowed } = dedupeLanesByFolder(lanes);
  const waiting = project.waiting && typeof project.waiting === 'object' ? project.waiting : {};
  const rows = unique.map((lane) => {
    const truth = laneIterationTruth(lane);
    const wait = waitingTextFreshness(waiting[lane.letter], lane, { statusAgeMin: project.statusAgeMin, laneLogAgeMin: lane.logAgeMin });
    return { ...lane, ...truth, waitingText: wait.text, waitingStale: wait.stale, waitingStaleReason: wait.reason, aliases: shadowed.filter((s) => s.sameAs === lane.n).map((s) => s.n) };
  });
  return { lanes: rows, shadowed, power: projectPowerLamp(rows), allStopped: allProjectCyclesStopped(rows), interrupted: rows.filter((r) => r.interrupted).map((r) => r.n) };
}
