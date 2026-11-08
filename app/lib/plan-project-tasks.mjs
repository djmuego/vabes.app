/** PLAN-T1 v0: join status tasks, lane work, and decisions for the project page. */

/**
 * @param {Record<string, unknown> | null} plan
 * @param {string} taskId
 */
export function matchTaskToModule(plan, taskId) {
  const id = String(taskId ?? '').trim().toUpperCase();
  if (!id || !plan || plan.state === 'no-data') return null;
  const modules = [];
  for (const g of plan.groups || []) {
    for (const m of g.modules || []) modules.push(m);
  }
  for (const m of plan.modules || []) {
    if (!modules.some((x) => x.id === m.id)) modules.push(m);
  }
  let best = null;
  let bestLen = 0;
  for (const m of modules) {
    if (!m || m.hidden) continue;
    for (const raw of m.slices || []) {
      const p = String(raw ?? '').trim().toUpperCase();
      if (!p) continue;
      if (id.startsWith(p) && p.length > bestLen) {
        best = m;
        bestLen = p.length;
      }
    }
  }
  return best;
}

/**
 * @param {Record<string, string>} tasks
 * @param {Array<Record<string, unknown>>} lanes
 * @param {Array<Record<string, unknown>>} decisions
 * @param {Record<string, unknown> | null} plan
 */
export function buildProjectTaskRows({ tasks = {}, lanes = [], decisions = [], plan = null }) {
  const rows = [];
  for (const [id, text] of Object.entries(tasks)) {
    const mod = matchTaskToModule(plan, id);
    rows.push({
      id,
      text: String(text ?? ''),
      kind: 'queue',
      moduleId: mod?.id ?? null,
      moduleTitle: mod?.title ?? null,
      lane: null,
      vendor: null,
      model: null,
      ownerWait: /ждёт|утверд|посмотр|одобр/i.test(String(text)),
      today: /^(P0-|PLAN-|PROJECT-|W89|EMBED)/i.test(id),
    });
  }
  for (const l of lanes) {
    const item = l.taskItem ? String(l.taskItem) : '';
    if (!item) continue;
    const mod = matchTaskToModule(plan, item);
    rows.push({
      id: item,
      text: item,
      kind: 'lane',
      moduleId: mod?.id ?? null,
      moduleTitle: mod?.title ?? null,
      lane: l.lane ? `№${l.n} ${l.lane}` : `№${l.n}`,
      vendor: l.vendor ?? null,
      model: l.model ?? null,
      ownerWait: false,
      today: true,
    });
  }
  for (const d of decisions) {
    if (!d || d.answered) continue;
    rows.push({
      id: String(d.id ?? 'decision'),
      text: String(d.what ?? d.recommendation ?? ''),
      kind: 'decision',
      moduleId: null,
      moduleTitle: null,
      lane: null,
      vendor: null,
      model: null,
      ownerWait: true,
      today: true,
      decisionKind: d.kind ?? null,
    });
  }
  return rows;
}

/**
 * @param {Array<ReturnType<typeof buildProjectTaskRows>[number]>} rows
 * @param {'all' | 'owner' | 'today'} filter
 */
export function filterProjectTaskRows(rows, filter) {
  const f = filter === 'owner' || filter === 'today' ? filter : 'all';
  if (f === 'all') return rows;
  if (f === 'owner') return rows.filter((r) => r.ownerWait || r.kind === 'decision');
  return rows.filter((r) => r.today);
}

/**
 * @param {Array<Record<string, unknown>>} lanes
 */
export function launchCapacitySummary(lanes) {
  let capLeft = 0;
  let capTotal = 0;
  let stopped = 0;
  for (const l of lanes || []) {
    if (l.cap != null && Number.isFinite(l.cap)) {
      capTotal += l.cap;
      capLeft += Math.max(0, Number(l.cap) - Number(l.capUsed || 0));
    }
    const p = String(l.power ?? '').toLowerCase();
    if (p === 'off' || p === 'down') stopped += 1;
  }
  return { capLeft, capTotal, stopped };
}

/**
 * @param {Record<string, unknown> | null} plan
 */
export function listStallHints(plan, language = 'ru') {
  if (!plan || plan.state !== 'ok') return [];
  const out = [];
  const ru = language !== 'en';
  for (const g of plan.groups || []) {
    for (const m of g.modules || []) {
      if (!m || m.hidden) continue;
      const hasSlices = Array.isArray(m.slices) && m.slices.length > 0;
      const v = m.verified;
      if (hasSlices && (v == null || v < 25) && m.dataState !== 'estimate') {
        out.push(ru ? `${m.title}: срезы есть, уровень < 25%` : `${m.title}: slices active, level < 25%`);
      }
    }
  }
  return out.slice(0, 5);
}
