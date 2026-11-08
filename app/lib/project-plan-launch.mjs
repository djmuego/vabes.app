/** W143 scaffold: project workspace «План и запуск» + layout for all 10 subsections. */
import {
  buildProjectTaskRows,
  filterProjectTaskRows,
  launchCapacitySummary,
  listStallHints,
} from './plan-project-tasks.mjs';

/** @type {ReadonlyArray<{ id: string, label: { ru: string, en: string }, default?: boolean, kind?: 'header' | 'overlay' | 'panel' }>} */
export const PROJECT_SUBSECTIONS = Object.freeze([
  { id: 'header', kind: 'header', label: { ru: 'Шапка проекта', en: 'Project header' } },
  { id: 'plan-launch', kind: 'panel', default: true, label: { ru: 'План и запуск', en: 'Plan & launch' } },
  { id: 'module-card', kind: 'overlay', label: { ru: 'Карточка модуля', en: 'Module card' } },
  { id: 'assign', kind: 'panel', label: { ru: 'Назначить задачу', en: 'Assign task' } },
  { id: 'cycles', kind: 'panel', label: { ru: 'Циклы проекта', en: 'Project agents' } },
  { id: 'execution', kind: 'panel', label: { ru: 'Настройки исполнения', en: 'Execution settings' } },
  { id: 'docs', kind: 'panel', label: { ru: 'Документы', en: 'Documents' } },
  { id: 'plan-journal', kind: 'panel', label: { ru: 'Журнал плана', en: 'Plan journal' } },
  { id: 'merge', kind: 'panel', label: { ru: 'Приёмка и в main', en: 'Accept & merge' } },
  { id: 'board', kind: 'panel', label: { ru: 'Доска и доказательства', en: 'Board & evidence' } },
]);

export const DEFAULT_PROJECT_SUB = 'plan-launch';

/**
 * @param {number | null | undefined} pct
 * @returns {'blue' | 'gold' | 'red' | 'muted'}
 */
export function planBarTone(pct) {
  if (pct == null || !Number.isFinite(pct)) return 'muted';
  if (pct >= 50) return 'blue';
  if (pct >= 25) return 'gold';
  return 'red';
}

/**
 * @param {number | null | undefined} value
 * @param {{ estimate?: boolean, language?: 'ru' | 'en' }} [options]
 */
export function formatPlanPercent(value, options = {}) {
  const { estimate = false, language = 'ru' } = options;
  if (value == null || !Number.isFinite(value)) {
    return language === 'en' ? 'no data' : 'нет данных';
  }
  const n = Math.max(0, Math.min(100, Math.round(value)));
  const core = `${n}%`;
  if (estimate) return language === 'en' ? `${core} · est.` : `${core} · оценка`;
  return core;
}

/**
 * @param {number | null | undefined} written
 * @param {number | null | undefined} verified
 */
export function moduleBarModel(written, verified, language = 'ru') {
  const estimate = written == null && verified == null;
  const w = Number.isFinite(written) ? written : null;
  const v = Number.isFinite(verified) ? verified : null;
  const tone = planBarTone(v ?? w);
  return {
    written: w,
    verified: v,
    writtenPct: formatPlanPercent(w ?? (estimate ? null : written), { estimate: estimate && w == null, language }),
    verifiedPct: formatPlanPercent(v ?? (estimate ? null : verified), { estimate: estimate && v == null, language }),
    tone,
  };
}

/**
 * @param {string} language
 * @param {string} ru
 * @param {string} en
 */
export function trProject(language, ru, en) {
  return language === 'en' ? en : ru;
}

/**
 * @param {string | undefined} reason
 * @param {'ru' | 'en'} language
 */
export function planNoDataReasonText(reason, language = 'ru') {
  const r = String(reason ?? '').trim();
  const map = {
    'modules.json-missing': trProject(language, 'нет файла modules.json', 'no modules.json file'),
    'modules.json-unreadable': trProject(language, 'modules.json не читается', 'modules.json unreadable'),
    'api-missing': trProject(language, 'сервер без /api/plan — перезапусти табло', 'server without /api/plan — restart board'),
    network: trProject(language, 'нет связи с табло', 'no connection to board'),
    'unknown-project': trProject(language, 'проект не в реестре', 'project not in registry'),
  };
  if (map[r]) return map[r];
  if (r.startsWith('modules.json:')) return trProject(language, 'битый JSON в modules.json', 'invalid JSON in modules.json');
  return r || trProject(language, 'причина не указана', 'reason unknown');
}

/** @param {Record<string, unknown> | null} plan @param {string} moduleId */
/**
 * @param {number | null | undefined} verified
 * @param {number | null | undefined} written
 * @param {string | undefined} planState
 * @param {'ru' | 'en'} language
 */
export function formatProjectStage(verified, written, planState, language = 'ru') {
  const lang = language === 'en' ? 'en' : 'ru';
  if (planState !== 'ok' || verified == null || !Number.isFinite(Number(verified))) {
    return {
      text: trProject(lang, 'Стадия: нет данных плана', 'Stage: no plan data'),
      tone: 'muted',
    };
  }
  const v = Number(verified);
  const tone = planBarTone(v);
  const w =
    written != null && Number.isFinite(Number(written))
      ? ` · ${trProject(lang, 'в main', 'in main')} ${formatPlanPercent(Number(written), { language: lang })}`
      : '';
  return {
    text: `${trProject(lang, 'Стадия', 'Stage')}: ${formatPlanPercent(v, { language: lang })}${w}`,
    tone,
  };
}

export function findPlanModule(plan, moduleId) {
  if (!plan || !moduleId) return null;
  const id = String(moduleId).trim();
  for (const g of plan.groups || []) {
    const hit = (g.modules || []).find((m) => m && String(m.id) === id);
    if (hit) return { ...hit, groupId: g.id, groupTitle: g.title };
  }
  const flat = (plan.modules || []).find((m) => m && String(m.id) === id);
  return flat ? { ...flat, groupId: flat.group, groupTitle: '' } : null;
}

/**
 * @param {{
 *   projectName: string,
 *   goal?: string | null,
 *   target?: string | null,
 *   written?: number | null,
 *   verified?: number | null,
 *   blockers?: string[],
 *   language?: 'ru' | 'en',
 *   esc: (s: string) => string,
 * }} input
 */
export function renderProjectHeader(input) {
  const esc = input.esc;
  const language = input.language === 'en' ? 'en' : 'ru';
  const bar = moduleBarModel(input.written, input.verified, language);
  const blockers = [
    ...(Array.isArray(input.stallHints) ? input.stallHints : []),
    ...(Array.isArray(input.blockers) ? input.blockers.filter(Boolean) : []),
  ].slice(0, 4);
  const goal = input.goal ? String(input.goal) : '';
  const target = input.target ? String(input.target) : '';
  const blockersHtml = blockers.length
    ? `<ul class="ppl-blockers">${blockers.map((b) => `<li data-user-content>${esc(String(b))}</li>`).join('')}</ul>`
    : `<p class="mut">${esc(trProject(language, 'Блокеров в статусе нет', 'No blockers in status'))}</p>`;
  return `<header class="ppl-header" data-project-part="header">
    <div class="ppl-header-main">
      <h2 class="ppl-project-name" data-user-content>${esc(input.projectName)}</h2>
      ${goal ? `<p class="ppl-goal"><span class="goal-label">${esc(trProject(language, 'Цель', 'Goal'))}</span> <span data-user-content>${esc(goal)}</span></p>` : `<p class="ppl-goal mut">${esc(trProject(language, 'Цель пока не указана', 'Goal not set yet'))}</p>`}
    </div>
    <dl class="ppl-header-stats">
      <div data-tone="${esc(bar.tone)}"><dt>${esc(trProject(language, 'Проверено', 'Verified'))}</dt><dd>${esc(bar.verifiedPct)}</dd></div>
      <div><dt>${esc(trProject(language, 'Написано', 'Written'))}</dt><dd>${esc(bar.writtenPct)}</dd></div>
      <div><dt>${esc(trProject(language, 'Целевая дата', 'Target'))}</dt><dd>${esc(target || trProject(language, 'не задана', 'not set'))}</dd></div>
    </dl>
    <section class="ppl-stuck" aria-labelledby="ppl-stuck-title">
      <h3 id="ppl-stuck-title">${esc(trProject(language, 'Где буксуем', 'Where we stall'))}</h3>
      ${blockersHtml}
    </section>
  </header>`;
}

/**
 * @param {{ id: string, title?: string, written?: number | null, verified?: number | null, hidden?: boolean }} mod
 * @param {{ esc: (s: string) => string, language?: 'ru' | 'en' }} ctx
 */
export function renderModuleBlock(mod, ctx) {
  const esc = ctx.esc;
  const language = ctx.language === 'en' ? 'en' : 'ru';
  if (mod?.hidden) return '';
  const id = String(mod?.id ?? '').trim();
  const title = String(mod?.title ?? (id || '—'));
  const bar = moduleBarModel(mod?.written, mod?.verified, language);
  const isEstimate = mod?.dataState === 'estimate' || mod?.estimateOnly;
  const isNoData = mod?.dataState === 'no-data';
  const wStyle = bar.written != null ? ` style="width:${Math.max(0, Math.min(100, bar.written))}%"` : '';
  const vStyle = bar.verified != null ? ` style="width:${Math.max(0, Math.min(100, bar.verified))}%"` : '';
  const estCls = isEstimate ? ' ppl-bar--estimate' : '';
  const modCls = isNoData ? ' ppl-module--nodata' : isEstimate ? ' ppl-module--estimate' : '';
  return `<button type="button" class="ppl-module${modCls}" data-plan-module="${esc(id)}" data-tone="${esc(bar.tone)}">
  <span class="ppl-module-title" data-user-content>${esc(title)}</span>
  <span class="ppl-bars" aria-hidden="true">
    <span class="ppl-bar ppl-bar-written${estCls}"><i${wStyle}></i></span>
    <span class="ppl-bar ppl-bar-verified${estCls}"><i${vStyle}></i></span>
  </span>
  <span class="ppl-module-pct">
    <span class="ppl-pct-written" title="${esc(trProject(language, 'Написано (в main)', 'Written (in main)'))}">${esc(bar.writtenPct)}</span>
    <span class="ppl-pct-verified" title="${esc(trProject(language, 'Проверено (уровень)', 'Verified (level)'))}">${esc(bar.verifiedPct)}</span>
  </span>
</button>`;
}

export function renderPlanGroup(group, ctx) {
  const esc = ctx.esc;
  const language = ctx.language === 'en' ? 'en' : 'ru';
  const modules = Array.isArray(group?.modules) ? group.modules : [];
  const visible = modules.filter((m) => m && !m.hidden);
  if (!visible.length) return '';
  const gid = String(group?.id ?? group?.title ?? 'group');
  const title = String(group?.title ?? gid);
  const gBar = moduleBarModel(group?.written, group?.verified, language);
  return `<details class="ppl-group" data-plan-group="${esc(gid)}" open>
  <summary class="ppl-group-head">
    <span class="ppl-group-title" data-user-content>${esc(title)}</span>
    <span class="ppl-group-pct" data-tone="${esc(gBar.tone)}">${esc(gBar.verifiedPct)}</span>
  </summary>
  <div class="ppl-group-grid">${visible.map((m) => renderModuleBlock(m, ctx)).join('')}</div>
</details>`;
}

export function renderPlanMap(plan, ctx) {
  const esc = ctx.esc;
  const language = ctx.language === 'en' ? 'en' : 'ru';
  if (!plan || plan.state === 'no-data') {
    const reason = planNoDataReasonText(plan?.reason, language);
    return `<div class="ppl-empty box"><p><b>${esc(trProject(language, 'Пока нет данных плана', 'No plan data yet'))}</b></p><p class="mut">${esc(reason)}</p></div>`;
  }
  const groups = Array.isArray(plan.groups) ? plan.groups : [];
  const orphan =
    Array.isArray(plan.modules) && plan.modules.length
      ? renderPlanGroup({ id: '_ungrouped', title: trProject(language, 'Модули', 'Modules'), modules: plan.modules }, ctx)
      : '';
  const body = groups.map((g) => renderPlanGroup(g, ctx)).join('') || orphan;
  if (!body) {
    return `<p class="ppl-empty mut">${esc(trProject(language, 'Список модулей пуст.', 'Module list is empty.'))}</p>`;
  }
  const totals = plan.totals && typeof plan.totals === 'object' ? plan.totals : {};
  const totalBar = moduleBarModel(totals.written, totals.verified, language);
  const source = plan.source === 'evidence' ? trProject(language, 'по BOARD', 'from BOARD') : trProject(language, 'оценка', 'estimate');
  return `<header class="ppl-map-head">
    <div class="ppl-totals" data-tone="${esc(totalBar.tone)}">
      <span>${esc(trProject(language, 'Проект', 'Project'))}</span>
      <strong>${esc(totalBar.verifiedPct)}</strong>
      <span class="mut">· ${esc(trProject(language, 'написано', 'written'))} ${esc(totalBar.writtenPct)}</span>
      <span class="dim">· ${esc(source)}</span>
    </div>
  </header>
  ${renderScopeSummary(plan, ctx)}
  <div class="ppl-map">${body}</div>`;
}

/**
 * @param {Record<string, unknown>} plan
 * @param {{ esc: (s: string) => string, language?: 'ru' | 'en' }} ctx
 */
export function renderScopeSummary(plan, ctx) {
  const esc = ctx.esc;
  const language = ctx.language === 'en' ? 'en' : 'ru';
  const totals = plan.totals && typeof plan.totals === 'object' ? plan.totals : {};
  const modules = Array.isArray(plan.modules) ? plan.modules.filter((m) => m && !m.hidden) : [];
  let sliceCount = 0;
  let docCount = 0;
  for (const m of modules) {
    if (Array.isArray(m.slices)) sliceCount += m.slices.length;
    if (Array.isArray(m.docs)) docCount += m.docs.length;
  }
  const baseline = plan.baseline && typeof plan.baseline === 'object' ? plan.baseline : null;
  const baselineNote = baseline?.note ? String(baseline.note) : '';
  const hidden = Number(totals.hiddenCount) || 0;
  return `<aside class="ppl-scope box" aria-labelledby="ppl-scope-title">
    <h3 id="ppl-scope-title">${esc(trProject(language, 'Сколько заложено', 'Planned scope'))}</h3>
    <dl class="ppl-scope-grid">
      <div><dt>${esc(trProject(language, 'Модули', 'Modules'))}</dt><dd>${esc(String(totals.moduleCount ?? modules.length))}${hidden ? ` <span class="mut">+${hidden} ${esc(trProject(language, 'скрыто', 'hidden'))}</span>` : ''}</dd></div>
      <div><dt>${esc(trProject(language, 'Срезы', 'Slices'))}</dt><dd>${esc(String(sliceCount))}</dd></div>
      <div><dt>${esc(trProject(language, 'Документы', 'Docs'))}</dt><dd>${esc(String(docCount))}</dd></div>
      <div><dt>${esc(trProject(language, 'База', 'Baseline'))}</dt><dd>${baselineNote ? esc(baselineNote) : esc(trProject(language, 'не зафиксирована', 'not recorded'))}</dd></div>
    </dl>
    <p class="mut ppl-legend">${esc(trProject(language, 'Светлая полоса — написано в main; сплошная — уровень проверки. Пунктир — только оценка.', 'Light bar — written in main; solid — verified level. Dashed — estimate only.'))}</p>
  </aside>`;
}

export function renderLaunchTray(power, ctx) {
  const esc = ctx.esc;
  const language = ctx.language === 'en' ? 'en' : 'ru';
  const on = Number.isFinite(power?.on) ? power.on : 0;
  const total = Number.isFinite(power?.total) ? power.total : 0;
  const draft = Number.isFinite(ctx.draftCount) ? ctx.draftCount : 0;
  const status = trProject(
    language,
    `${on}/${total} циклов в работе · в очереди ${draft}`,
    `${on}/${total} agents running · queued ${draft}`,
  );
  const cap = launchCapacitySummary(ctx.lanes || []);
  const extra =
    cap.capTotal > 0
      ? trProject(
          language,
          `Осталось итераций сегодня: ${cap.capLeft} из ${cap.capTotal} · остановлено циклов: ${cap.stopped}`,
          `Iterations left today: ${cap.capLeft} of ${cap.capTotal} · stopped agents: ${cap.stopped}`,
        )
      : trProject(
          language,
          `Остановлено циклов: ${cap.stopped} (лимиты не заданы)`,
          `Stopped agents: ${cap.stopped} (no caps set)`,
        );
  return `<footer class="ppl-launch-tray" aria-label="${esc(trProject(language, 'Запуск циклов', 'Cycle launch'))}">
    <p class="ppl-launch-status mut">${esc(status)}</p>
    <div class="ppl-launch-actions">
      <button type="button" class="btn" data-plan-launch="add" title="${esc(trProject(language, 'W154 — позже', 'W154 — later'))}">+ ${esc(trProject(language, 'В запуск', 'Add to run'))}</button>
      <button type="button" class="btn" data-plan-launch="prepare" disabled>${esc(trProject(language, 'Подготовить', 'Prepare'))}</button>
      <button type="button" class="btn pri" data-plan-launch="start">${esc(trProject(language, 'Запустить', 'Start'))}</button>
    </div>
    <p class="ppl-launch-extra mut">${esc(extra)}</p>
  </footer>`;
}

/**
 * @param {Array<Record<string, unknown>>} rows
 * @param {{ esc: (s: string) => string, language?: 'ru' | 'en' }} ctx
 */
export function renderTasksNow(rows, ctx) {
  const esc = ctx.esc;
  const language = ctx.language === 'en' ? 'en' : 'ru';
  if (!rows.length) {
    return `<p class="mut">${esc(trProject(language, 'Нет задач в выбранном фильтре.', 'No tasks for this filter.'))}</p>`;
  }
  const list = rows
    .slice(0, 12)
    .map((r) => {
      const mod =
        r.moduleTitle != null
          ? `<span class="ppl-task-mod">${esc(String(r.moduleTitle))}</span>`
          : `<span class="mut">—</span>`;
      const who =
        r.lane != null
          ? `<span class="ppl-task-lane">${esc(String(r.lane))}</span>`
          : r.kind === 'decision'
            ? `<span class="ppl-task-lane">${esc(trProject(language, 'Решение', 'Decision'))}</span>`
            : `<span class="mut">${esc(trProject(language, 'очередь', 'queue'))}</span>`;
      const meta = [r.vendor, r.model].filter(Boolean).join(' · ');
      return `<li class="ppl-task" data-task-kind="${esc(String(r.kind))}">
        <div class="ppl-task-top"><strong>${esc(String(r.id))}</strong> ${mod}</div>
        <p class="ppl-task-text" data-user-content>${esc(String(r.text))}</p>
        <p class="ppl-task-meta mut">${who}${meta ? ` · ${esc(meta)}` : ''}</p>
      </li>`;
    })
    .join('');
  return `<ul class="ppl-task-list">${list}</ul>`;
}

/**
 * @param {{
 *   esc: (s: string) => string,
 *   language?: 'ru' | 'en',
 *   plan: unknown,
 *   power: unknown,
 *   loading?: boolean,
 *   taskFilter?: string,
 *   projectStatus?: { tasks?: Record<string, string>, decisions?: unknown[], queue?: unknown, waiting?: unknown },
 *   lanes?: unknown[],
 * }} ctx
 */
export function renderPlanLaunchPanel(ctx) {
  const esc = ctx.esc;
  const language = ctx.language === 'en' ? 'en' : 'ru';
  const filter = ctx.taskFilter === 'owner' || ctx.taskFilter === 'today' ? ctx.taskFilter : 'all';
  const filters = ['owner', 'all', 'today'].map((id) => {
    const labels = {
      owner: trProject(language, 'Ждёт меня', 'Waiting on me'),
      all: trProject(language, 'Все', 'All'),
      today: trProject(language, '★ Сегодня', '★ Today'),
    };
    const on = id === filter ? ' on' : '';
    return `<button type="button" class="ppl-filter${on}" data-plan-filter="${esc(id)}">${esc(labels[id])}</button>`;
  });
  const ps = ctx.projectStatus || {};
  const taskRows = filterProjectTaskRows(
    buildProjectTaskRows({
      tasks: ps.tasks || {},
      lanes: ctx.lanes || [],
      decisions: Array.isArray(ps.decisions) ? ps.decisions : [],
      plan: ctx.plan && typeof ctx.plan === 'object' ? ctx.plan : null,
    }),
    filter,
  );
  const map = ctx.loading
    ? `<p class="ppl-empty mut">${esc(trProject(language, 'Загружаю план…', 'Loading plan…'))}</p>`
    : renderPlanMap(ctx.plan, { esc, language });
  return `<section class="ppl-panel-body" data-project-part="plan-launch">
    <div class="ppl-filters" role="group" aria-label="${esc(trProject(language, 'Фильтр задач', 'Task filter'))}">${filters.join('')}</div>
    <div class="ppl-now box">
      <h3>${esc(trProject(language, 'Задачи сейчас', 'Tasks now'))}</h3>
      ${renderTasksNow(taskRows, { esc, language })}
    </div>
    <h3 class="ppl-section-title">${esc(trProject(language, 'Карта модулей', 'Module map'))}</h3>
    ${map}
    ${renderLaunchTray(ctx.power || {}, { esc, language, draftCount: 0, lanes: ctx.lanes })}
  </section>`;
}

function powerClass(power) {
  const p = String(power ?? '').toLowerCase();
  if (p === 'on' || p === 'stopping') return 'on';
  if (p === 'stuck' || p === 'down') return 'bad';
  if (p === 'hold') return 'warn';
  return 'off';
}

/**
 * @param {{
 *   n: number,
 *   lane?: string,
 *   vendor?: string,
 *   model?: string,
 *   state?: string,
 *   stateLabel?: string,
 *   power?: string,
 *   cap?: number | null,
 *   capUsed?: number | null,
 *   taskItem?: string,
 *   taskLabel?: string,
 * }} lane
 * @param {{ esc: (s: string) => string, language?: 'ru' | 'en' }} ctx
 */
export function renderProjectCycleRow(lane, ctx) {
  const esc = ctx.esc;
  const language = ctx.language === 'en' ? 'en' : 'ru';
  const n = Number(lane?.n);
  if (!Number.isFinite(n)) return '';
  const pwr = powerClass(lane.power);
  const cap =
    lane.cap != null && Number.isFinite(lane.cap)
      ? `${lane.capUsed ?? 0}/${lane.cap}`
      : trProject(language, '—', '—');
  const task = lane.taskItem
    ? `<span class="k">${esc(lane.taskLabel || '')}</span> <span data-user-content>${esc(lane.taskItem)}</span>`
    : '';
  const note = task || `<span class="mut">${esc(lane.stateLabel || lane.state || '')}</span>`;
  return `<article class="ppl-cycle ppl-cycle--${esc(pwr)}" data-card="${esc(String(n))}">
    <button type="button" class="ppl-cycle-power" data-tog="${esc(String(n))}" title="${esc(trProject(language, 'Запуск / остановка', 'Start / stop'))}"><span class="lamp"></span></button>
    <div class="ppl-cycle-main">
      <span class="ppl-cycle-n">№${esc(String(n))}</span>
      <b class="ppl-cycle-lane" data-user-content>${esc(String(lane.lane || ''))}</b>
      <span class="ppl-cycle-meta mut">${esc([lane.vendor, lane.model].filter(Boolean).join(' · '))}</span>
    </div>
    <div class="ppl-cycle-now">${note}</div>
    <div class="ppl-cycle-cap" title="${esc(trProject(language, 'Итерации сегодня', 'Iterations today'))}">${esc(cap)}</div>
    <button type="button" class="btn ppl-cycle-open" data-card="${esc(String(n))}">${esc(trProject(language, 'Окно', 'Open'))}</button>
  </article>`;
}

/**
 * @param {{
 *   esc: (s: string) => string,
 *   language?: 'ru' | 'en',
 *   projectKey?: string,
 *   lanes?: unknown[],
 * }} ctx
 */
export function renderProjectCyclesPanel(ctx) {
  const esc = ctx.esc;
  const language = ctx.language === 'en' ? 'en' : 'ru';
  const lanes = Array.isArray(ctx.lanes) ? ctx.lanes : [];
  const key = String(ctx.projectKey || '');
  const list = lanes.length
    ? `<div class="ppl-cycle-list">${lanes.map((l) => renderProjectCycleRow(l, ctx)).join('')}</div>`
    : `<p class="ppl-empty mut">${esc(trProject(language, 'У этого проекта пока нет циклов в реестре.', 'This project has no agents in the registry yet.'))}</p>
    <button type="button" class="btn" data-project-action="cycle" data-project-key="${esc(key)}">${esc(trProject(language, 'Добавить цикл', 'Add agent'))}</button>`;
  return `<section class="ppl-panel-body ppl-cycles" data-project-part="cycles">
    <p class="mut">${esc(trProject(language, 'Только циклы выбранного проекта. Управление питанием — ⏻ или кнопка проекта в шапке.', 'Agents for this project only. Power: ⏻ or the project button in the header.'))}</p>
    ${list}
    ${lanes.length ? `<div class="ppl-cycles-foot"><button type="button" class="btn" data-go="lanes">${esc(trProject(language, 'Все карточки циклов', 'All agent cards'))}</button></div>` : ''}
  </section>`;
}

/**
 * @param {string} subsectionId
 * @param {{ esc: (s: string) => string, language?: 'ru' | 'en', moduleId?: string }} ctx
 */
/**
 * @param {Record<string, unknown> | null} plan
 * @param {{ esc: (s: string) => string, language?: 'ru' | 'en' }} ctx
 */
export function renderDocsPanel(plan, ctx) {
  const esc = ctx.esc;
  const language = ctx.language === 'en' ? 'en' : 'ru';
  const mapDocs = Array.isArray(plan?.mapDocs) ? plan.mapDocs : [];
  const hot = Array.isArray(plan?.hotFiles) ? plan.hotFiles : [];
  const mapList = mapDocs.length
    ? `<ul class="ppl-doc-list">${mapDocs.map((p) => `<li><code data-user-content>${esc(String(p))}</code></li>`).join('')}</ul>`
    : `<p class="mut">${esc(trProject(language, 'Карта в lanes.json (mapDocs) не задана.', 'No mapDocs in lanes.json.'))}</p>`;
  const hotList = hot.length
    ? `<ul class="ppl-doc-list">${hot.map((p) => `<li><code>${esc(String(p))}</code></li>`).join('')}</ul>`
    : '';
  return `<section class="ppl-panel-body" data-project-part="docs">
    <h3>${esc(trProject(language, 'Карта и Obsidian', 'Map & vault'))}</h3>
    ${mapList}
    ${hot.length ? `<h4>${esc(trProject(language, 'Горячие файлы (merge)', 'Hot files (merge)'))}</h4>${hotList}` : ''}
    <p class="mut">${esc(trProject(language, 'Открытие файлов — в проводнике или Obsidian. Скелет vault на диске позже.', 'Open files in Explorer or Obsidian. Vault skeleton deploy later.'))}</p>
  </section>`;
}

/**
 * @param {Record<string, unknown> | null} plan
 * @param {{ esc: (s: string) => string, language?: 'ru' | 'en' }} ctx
 */
export function renderPlanJournalPanel(plan, ctx) {
  const esc = ctx.esc;
  const language = ctx.language === 'en' ? 'en' : 'ru';
  const ch = plan?.changes && typeof plan.changes === 'object' ? plan.changes : null;
  const hist = plan?.history && typeof plan.history === 'object' ? plan.history : null;
  const status = !ch?.present
    ? trProject(language, 'Файл modules-changes.jsonl ещё не создан.', 'modules-changes.jsonl not created yet.')
    : trProject(
        language,
        `Записей: ${ch.lines ?? 0}${ch.badLines ? ` · битых строк: ${ch.badLines}` : ''}`,
        `Entries: ${ch.lines ?? 0}${ch.badLines ? ` · bad lines: ${ch.badLines}` : ''}`,
      );
  const histText = hist?.present
    ? trProject(language, `Снимков: ${hist.lines ?? 0}`, `Snapshots: ${hist.lines ?? 0}`)
    : trProject(language, 'modules-history.jsonl пишет только табло.', 'modules-history.jsonl is board-only.');
  return `<section class="ppl-panel-body" data-project-part="plan-journal">
    <h3>${esc(trProject(language, 'Журнал изменений плана', 'Plan change log'))}</h3>
    <p>${esc(status)}</p>
    <p class="mut">${esc(histText)}</p>
  </section>`;
}

/**
 * @param {Record<string, unknown> | null} plan
 * @param {string | null | undefined} moduleId
 * @param {{ esc: (s: string) => string, language?: 'ru' | 'en' }} ctx
 */
export function renderModuleCardPanel(plan, moduleId, ctx) {
  const esc = ctx.esc;
  const language = ctx.language === 'en' ? 'en' : 'ru';
  const mod = findPlanModule(plan, moduleId);
  if (!mod) {
    return `<section class="ppl-panel-body ppl-overlay-stub" data-project-part="module-card">
      <p class="mut">${esc(trProject(language, 'Выбери модуль на карте.', 'Pick a module on the map.'))}</p>
      <button type="button" class="btn" data-project-sub="plan-launch">${esc(trProject(language, 'К карте', 'Back to map'))}</button>
    </section>`;
  }
  const bar = moduleBarModel(mod.written, mod.verified, language);
  const slices = Array.isArray(mod.slices) && mod.slices.length ? mod.slices.join(', ') : '—';
  const docs = Array.isArray(mod.docs) && mod.docs.length
    ? `<ul>${mod.docs.map((d) => `<li><code data-user-content>${esc(String(d))}</code></li>`).join('')}</ul>`
    : `<p class="mut">—</p>`;
  return `<section class="ppl-panel-body ppl-module-card" data-project-part="module-card">
    <button type="button" class="btn ppl-back" data-project-sub="plan-launch">← ${esc(trProject(language, 'Карта', 'Map'))}</button>
    <header class="ppl-module-card-head">
      <h3 data-user-content>${esc(String(mod.title))}</h3>
      <p class="mut">${esc([mod.groupTitle, mod.weight, mod.phase].filter(Boolean).join(' · '))}</p>
    </header>
  <div class="ppl-bars ppl-bars-lg" data-tone="${esc(bar.tone)}">
      <span class="ppl-bar ppl-bar-written${mod.dataState === 'estimate' ? ' ppl-bar--estimate' : ''}"><i style="width:${bar.written != null ? Math.max(0, Math.min(100, bar.written)) : 0}%"></i></span>
      <span class="ppl-bar ppl-bar-verified${mod.dataState === 'estimate' ? ' ppl-bar--estimate' : ''}"><i style="width:${bar.verified != null ? Math.max(0, Math.min(100, bar.verified)) : 0}%"></i></span>
    </div>
    <p><b>${esc(bar.verifiedPct)}</b> <span class="mut">/ ${esc(bar.writtenPct)}</span></p>
    <h4>${esc(trProject(language, 'Префиксы срезов', 'Slice prefixes'))}</h4>
    <p><code>${esc(slices)}</code></p>
    <h4>${esc(trProject(language, 'Документы модуля', 'Module docs'))}</h4>
    ${docs}
  </section>`;
}

/**
 * @param {{
 *   esc: (s: string) => string,
 *   language?: 'ru' | 'en',
 *   lanes?: unknown[],
 *   waiting?: Record<string, string>,
 * }} ctx
 */
export function renderExecutionPanel(ctx) {
  const esc = ctx.esc;
  const language = ctx.language === 'en' ? 'en' : 'ru';
  const lanes = Array.isArray(ctx.lanes) ? ctx.lanes : [];
  const waiting = ctx.waiting && typeof ctx.waiting === 'object' ? ctx.waiting : {};
  const rows = lanes
    .map((l) => {
      const cap =
        l.cap != null
          ? `${l.capUsed ?? 0}/${l.cap}`
          : trProject(language, 'без лимита', 'no cap');
      return `<tr>
        <td>№${esc(String(l.n))}</td>
        <td data-user-content>${esc(String(l.lane || ''))}</td>
        <td>${esc(String(l.model || l.vendor || ''))}</td>
        <td>${esc(String(l.stateLabel || l.state || ''))}</td>
        <td><code>${esc(cap)}</code></td>
        <td><button type="button" class="btn sm" data-tog="${esc(String(l.n))}">⏻</button></td>
      </tr>`;
    })
    .join('');
  const waitList = Object.entries(waiting)
    .map(([k, v]) => `<li><b>${esc(k)}</b>: <span data-user-content>${esc(String(v))}</span></li>`)
    .join('');
  return `<section class="ppl-panel-body" data-project-part="execution">
    <p class="mut">${esc(trProject(language, 'Дневные лимиты и питание циклов проекта. Смена модели — в настройках цикла (карточка).', 'Daily caps and agent power for this project.'))}</p>
    <div class="ppl-table-wrap"><table class="ppl-table"><thead><tr>
      <th>#</th><th>${esc(trProject(language, 'Цикл', 'Agent'))}</th><th>${esc(trProject(language, 'Модель', 'Model'))}</th><th>${esc(trProject(language, 'Состояние', 'State'))}</th><th>cap</th><th></th>
    </tr></thead><tbody>${rows || `<tr><td colspan="6" class="mut">${esc(trProject(language, 'Нет циклов', 'No agents'))}</td></tr>`}</tbody></table></div>
    ${waitList ? `<h4>${esc(trProject(language, 'Ожидание', 'Waiting'))}</h4><ul class="ppl-wait-list">${waitList}</ul>` : ''}
  </section>`;
}

/**
 * @param {Record<string, unknown> | null} plan
 * @param {{ esc: (s: string) => string, language?: 'ru' | 'en' }} ctx
 */
export function renderBoardPanel(plan, ctx) {
  const esc = ctx.esc;
  const language = ctx.language === 'en' ? 'en' : 'ru';
  if (!plan || plan.state !== 'ok') {
    return `<section class="ppl-panel-body ppl-stub" data-project-part="board">
      <p class="mut">${esc(trProject(language, 'Нужна карта modules.json и BOARD для уровней.', 'Need modules.json and BOARD for levels.'))}</p>
    </section>`;
  }
  const source =
    plan.source === 'evidence'
      ? trProject(language, 'Уровни с BOARD', 'Levels from BOARD')
      : trProject(language, 'Только оценка', 'Estimate only');
  const items = [];
  for (const g of plan.groups || []) {
    for (const m of g.modules || []) {
      if (!m || m.hidden) continue;
      items.push({ title: m.title, verified: m.verified, written: m.written, state: m.dataState });
    }
  }
  items.sort((a, b) => (Number(b.verified) || 0) - (Number(a.verified) || 0));
  const list = items
    .slice(0, 20)
    .map((m) => {
      const bar = moduleBarModel(m.written, m.verified, language);
      return `<tr data-tone="${esc(bar.tone)}">
        <td data-user-content>${esc(String(m.title))}</td>
        <td>${esc(bar.verifiedPct)}</td>
        <td>${esc(bar.writtenPct)}</td>
        <td class="mut">${esc(String(m.state || ''))}</td>
      </tr>`;
    })
    .join('');
  return `<section class="ppl-panel-body" data-project-part="board">
    <p class="mut">${esc(source)}${plan.updated ? ` · ${esc(String(plan.updated))}` : ''}</p>
    <div class="ppl-table-wrap"><table class="ppl-table"><thead><tr>
      <th>${esc(trProject(language, 'Модуль', 'Module'))}</th>
      <th>${esc(trProject(language, 'Уровень', 'Level'))}</th>
      <th>${esc(trProject(language, 'В main', 'In main'))}</th>
      <th>${esc(trProject(language, 'Источник', 'Source'))}</th>
    </tr></thead><tbody>${list}</tbody></table></div>
  </section>`;
}

export function renderSubsectionStub(subsectionId, ctx) {
  const esc = ctx.esc;
  const language = ctx.language === 'en' ? 'en' : 'ru';
  const meta = PROJECT_SUBSECTIONS.find((s) => s.id === subsectionId);
  const title = meta ? trProject(language, meta.label.ru, meta.label.en) : subsectionId;
  if (subsectionId === 'module-card') {
    return renderModuleCardPanel(ctx.plan || null, ctx.moduleId, ctx);
  }
  const notes = {
    assign: trProject(language, 'PLAN-A1…A3: циклы, бриф, «Назначить»', 'PLAN-A1…A3: lanes, brief, assign'),
    cycles: trProject(language, 'Лейны этого проекта: ⏻ и cap', 'This project’s lanes: power and cap'),
    execution: trProject(language, 'Kill-switch моделей и дневные лимиты', 'Model kill-switch and daily caps'),
    docs: trProject(language, 'Ссылки modules.json, Obsidian, «Развернуть скелет»', 'modules.json links, Obsidian, skeleton deploy'),
    'plan-journal': trProject(language, 'modules-changes.jsonl', 'modules-changes.jsonl'),
    merge: trProject(language, 'PLAN-S1: слияние через ENGINE-INTEG', 'PLAN-S1: merge via ENGINE-INTEG'),
    board: trProject(language, 'BOARD, уровни 0–100, GO на SHA', 'BOARD, levels 0–100, GO at SHA'),
  };
  const note = notes[subsectionId] || trProject(language, 'Скелет подраздела', 'Subsection scaffold');
  return `<section class="ppl-panel-body ppl-stub" data-project-part="${esc(subsectionId)}">
    <h3>${esc(title)}</h3>
    <p class="mut">${esc(note)}</p>
  </section>`;
}

/**
 * @param {{
 *   esc: (s: string) => string,
 *   language?: 'ru' | 'en',
 *   projects?: Array<{
 *     key: string,
 *     name: string,
 *     lamp?: string,
 *     on?: number,
 *     total?: number,
 *     goal?: string | null,
 *     description?: string | null,
 *     verified?: number | null,
 *     written?: number | null,
 *     planState?: string | null,
 *     openDecisions?: number,
 *     taskCount?: number,
 *   }>,
 * }} input
 */
export function renderProjectList(input) {
  const esc = input.esc;
  const language = input.language === 'en' ? 'en' : 'ru';
  const rows = Array.isArray(input.projects) ? input.projects.filter((p) => p && p.key && p.key !== 'all') : [];
  if (!rows.length) {
    return `<div class="ppl-list-screen">${emptyListMessage(esc, language)}</div>`;
  }
  const cards = rows
    .map((p) => {
      const lamp = String(p.lamp || 'gray');
      const cnt = `${Number(p.on) || 0}/${Number(p.total) || 0}`;
      const desc = String(
        p.description || p.goal || trProject(language, 'Краткое описание появится в status.json.', 'Short description will come from status.json.'),
      ).trim();
      const stage = formatProjectStage(p.verified, p.written, p.planState, language);
      const meta = [
        `${cnt} ${trProject(language, 'циклов', 'agents')}`,
        p.openDecisions ? trProject(language, `решений: ${p.openDecisions}`, `decisions: ${p.openDecisions}`) : null,
        p.taskCount ? trProject(language, `задач: ${p.taskCount}`, `tasks: ${p.taskCount}`) : null,
      ]
        .filter(Boolean)
        .join(' · ');
      return `<article class="ppl-list-card" data-tone="${esc(lamp)}">
        <button type="button" class="ppl-list-open" data-project-pick="${esc(p.key)}">
          <span class="lamp g-${esc(lamp)}" aria-hidden="true"></span>
          <span class="ppl-list-main">
            <b data-user-content>${esc(p.name)}</b>
            <span class="ppl-list-stage" data-stage-tone="${esc(stage.tone)}">${esc(stage.text)}</span>
          </span>
          <span class="ppl-list-chev" aria-hidden="true">›</span>
        </button>
        <p class="ppl-list-desc" data-user-content>${esc(desc)}</p>
        <p class="ppl-list-meta mut">${esc(meta)}</p>
      </article>`;
    })
    .join('');
  return `<div class="ppl-list-screen" data-project-part="list">
    <p class="mut ppl-list-lead">${esc(trProject(language, 'Выбери проект — внутри карта модулей, задачи, циклы и доска.', 'Pick a project — inside: module map, tasks, agents, and board.'))}</p>
    <div class="ppl-list-grid" role="list">${cards}</div>
  </div>`;
}

function emptyListMessage(esc, language) {
  return `<p class="ppl-empty mut">${esc(trProject(language, 'Проекты ещё не зарегистрированы в табло.', 'No projects registered on the board yet.'))}</p>`;
}

/**
 * @param {{
 *   projectKey: string,
 *   projectName: string,
 *   activeSub?: string,
 *   plan: Record<string, unknown> | null,
 *   power: Record<string, unknown> | null,
 *   goal?: string | null,
 *   target?: string | null,
 *   blockers?: string[],
 *   loading?: boolean,
 *   moduleId?: string | null,
 *   lanes?: unknown[],
 *   taskFilter?: string,
 *   projectStatus?: { tasks?: Record<string, string>, decisions?: unknown[], queue?: unknown, waiting?: Record<string, string> },
 *   language?: 'ru' | 'en',
 *   esc: (s: string) => string,
 * }} input
 */
export function renderProjectWorkspace(input) {
  const esc = input.esc;
  const language = input.language === 'en' ? 'en' : 'ru';
  const activeSub = input.activeSub || DEFAULT_PROJECT_SUB;
  const tabs = PROJECT_SUBSECTIONS.filter((s) => s.kind === 'panel' || s.kind === 'overlay');
  const subnav = tabs
    .map((t) => {
      const label = trProject(language, t.label.ru, t.label.en);
      const on = t.id === activeSub ? ' aria-selected="true" class="ppl-tab on"' : ' class="ppl-tab"';
      return `<button type="button" role="tab"${on} data-project-sub="${esc(t.id)}">${esc(label)}</button>`;
    })
    .join('');
  const planRec = input.plan && typeof input.plan === 'object' ? input.plan : null;
  const totals = planRec && planRec.state !== 'no-data' ? planRec.totals : {};
  const planTarget =
    input.target ||
    (planRec?.target && typeof planRec.target === 'object'
      ? planRec.target.label || planRec.target.date
      : null);
  const stallHints = listStallHints(planRec, language);
  const header = renderProjectHeader({
    esc,
    language,
    projectName: input.projectName,
    goal: input.goal,
    target: planTarget,
    written: totals?.written ?? null,
    verified: totals?.verified ?? null,
    blockers: input.blockers,
    stallHints,
  });
  let body;
  if (activeSub === 'plan-launch') {
    body = renderPlanLaunchPanel({
      esc,
      language,
      plan: input.plan,
      power: input.power,
      loading: input.loading,
      taskFilter: input.taskFilter,
      projectStatus: input.projectStatus,
      lanes: input.lanes,
    });
  } else if (activeSub === 'module-card') {
    body = renderModuleCardPanel(input.plan, input.moduleId, { esc, language });
  } else if (activeSub === 'docs') {
    body = renderDocsPanel(input.plan, { esc, language });
  } else if (activeSub === 'plan-journal') {
    body = renderPlanJournalPanel(input.plan, { esc, language });
  } else if (activeSub === 'cycles') {
    body = renderProjectCyclesPanel({
      esc,
      language,
      projectKey: input.projectKey,
      lanes: input.lanes,
    });
  } else if (activeSub === 'execution') {
    body = renderExecutionPanel({
      esc,
      language,
      lanes: input.lanes,
      waiting: input.projectStatus?.waiting,
    });
  } else if (activeSub === 'board') {
    body = renderBoardPanel(input.plan, { esc, language });
  } else {
    body = renderSubsectionStub(activeSub, { esc, language });
  }
  return `<div class="ppl-shell" data-project-key="${esc(input.projectKey)}">
    <button type="button" class="btn ppl-back ppl-back-top" data-project-back>← ${esc(trProject(language, 'Все проекты', 'All projects'))}</button>
    ${header}
    <nav class="ppl-subnav" role="tablist" aria-label="${esc(trProject(language, 'Подразделы проекта', 'Project sections'))}">${subnav}</nav>
    <div class="ppl-panel" role="tabpanel">${body}</div>
  </div>`;
}

/** @deprecated use renderProjectWorkspace */
export function renderPlanLaunchPage(input) {
  return renderProjectWorkspace({ ...input, activeSub: DEFAULT_PROJECT_SUB });
}
