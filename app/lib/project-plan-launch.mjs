/** W143 scaffold: project workspace «План и запуск» + layout for all 10 subsections. */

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
  const blockers = Array.isArray(input.blockers) ? input.blockers.filter(Boolean).slice(0, 3) : [];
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
  const wStyle = bar.written != null ? ` style="width:${Math.max(0, Math.min(100, bar.written))}%"` : '';
  const vStyle = bar.verified != null ? ` style="width:${Math.max(0, Math.min(100, bar.verified))}%"` : '';
  return `<button type="button" class="ppl-module" data-plan-module="${esc(id)}" data-tone="${esc(bar.tone)}">
  <span class="ppl-module-title" data-user-content>${esc(title)}</span>
  <span class="ppl-bars" aria-hidden="true">
    <span class="ppl-bar ppl-bar-written"><i${wStyle}></i></span>
    <span class="ppl-bar ppl-bar-verified"><i${vStyle}></i></span>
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
    const reason = String(plan?.reason ?? '');
    const hint = trProject(
      language,
      'Карта модулей появится, когда у проекта будет .dispatch/modules.json (PLAN-INTEG).',
      'The module map appears when the project has .dispatch/modules.json (PLAN-INTEG).',
    );
    return `<div class="ppl-empty box"><p><b>${esc(trProject(language, 'Пока нет данных плана', 'No plan data yet'))}</b></p><p class="mut">${esc(hint)}${reason ? ` <span class="dim">(${esc(reason)})</span>` : ''}</p></div>`;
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
  return `<header class="ppl-map-head">
    <div class="ppl-totals" data-tone="${esc(totalBar.tone)}">
      <span>${esc(trProject(language, 'Проект', 'Project'))}</span>
      <strong>${esc(totalBar.verifiedPct)}</strong>
      <span class="mut">· ${esc(trProject(language, 'написано', 'written'))} ${esc(totalBar.writtenPct)}</span>
    </div>
  </header>
  <div class="ppl-map">${body}</div>`;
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
  return `<footer class="ppl-launch-tray" aria-label="${esc(trProject(language, 'Запуск циклов', 'Cycle launch'))}">
    <p class="ppl-launch-status mut">${esc(status)}</p>
    <div class="ppl-launch-actions">
      <button type="button" class="btn" data-plan-launch="add" title="${esc(trProject(language, 'W154 — позже', 'W154 — later'))}">+ ${esc(trProject(language, 'В запуск', 'Add to run'))}</button>
      <button type="button" class="btn" data-plan-launch="prepare" disabled>${esc(trProject(language, 'Подготовить', 'Prepare'))}</button>
      <button type="button" class="btn pri" data-plan-launch="start">${esc(trProject(language, 'Запустить', 'Start'))}</button>
    </div>
    <p class="ppl-launch-extra mut">${esc(trProject(language, 'Ещё можно запустить — после PLAN-S3 (мощность)', 'More capacity — after PLAN-S3'))}</p>
  </footer>`;
}

/**
 * @param {{ esc: (s: string) => string, language?: 'ru' | 'en', plan: unknown, power: unknown, loading?: boolean }} ctx
 */
export function renderPlanLaunchPanel(ctx) {
  const esc = ctx.esc;
  const language = ctx.language === 'en' ? 'en' : 'ru';
  const filters = ['owner', 'all', 'today'].map((id) => {
    const labels = {
      owner: trProject(language, 'Ждёт меня', 'Waiting on me'),
      all: trProject(language, 'Все', 'All'),
      today: trProject(language, '★ Сегодня', '★ Today'),
    };
    const on = id === 'all' ? ' on' : '';
    return `<button type="button" class="ppl-filter${on}" data-plan-filter="${esc(id)}" disabled>${esc(labels[id])}</button>`;
  });
  const map = ctx.loading
    ? `<p class="ppl-empty mut">${esc(trProject(language, 'Загружаю план…', 'Loading plan…'))}</p>`
    : renderPlanMap(ctx.plan, { esc, language });
  return `<section class="ppl-panel-body" data-project-part="plan-launch">
    <div class="ppl-filters" role="group" aria-label="${esc(trProject(language, 'Фильтр задач', 'Task filter'))}">${filters.join('')}</div>
    <div class="ppl-now box">
      <h3>${esc(trProject(language, 'Задачи сейчас', 'Tasks now'))}</h3>
      <p class="mut">${esc(trProject(language, 'Герой · цикл · модель — после PLAN-T1', 'Hero · lane · model — after PLAN-T1'))}</p>
    </div>
    <h3 class="ppl-section-title">${esc(trProject(language, 'Карта модулей', 'Module map'))}</h3>
    ${map}
    ${renderLaunchTray(ctx.power || {}, { esc, language, draftCount: 0 })}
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
export function renderSubsectionStub(subsectionId, ctx) {
  const esc = ctx.esc;
  const language = ctx.language === 'en' ? 'en' : 'ru';
  const meta = PROJECT_SUBSECTIONS.find((s) => s.id === subsectionId);
  const title = meta ? trProject(language, meta.label.ru, meta.label.en) : subsectionId;
  if (subsectionId === 'module-card') {
    const mid = ctx.moduleId ? String(ctx.moduleId) : trProject(language, 'модуль', 'module');
    return `<section class="ppl-panel-body ppl-overlay-stub" data-project-part="module-card">
      <h3>${esc(title)} · ${esc(mid)}</h3>
      <p class="mut">${esc(trProject(language, 'Срезы, документы, «Принял» — срез PLAN-5', 'Slices, docs, owner accept — PLAN-5 slice'))}</p>
    </section>`;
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
  const totals = input.plan && typeof input.plan === 'object' && input.plan.state !== 'no-data' ? input.plan.totals : {};
  const header = renderProjectHeader({
    esc,
    language,
    projectName: input.projectName,
    goal: input.goal,
    target: input.target,
    written: totals?.written ?? null,
    verified: totals?.verified ?? null,
    blockers: input.blockers,
  });
  let body;
  if (activeSub === 'plan-launch') {
    body = renderPlanLaunchPanel({
      esc,
      language,
      plan: input.plan,
      power: input.power,
      loading: input.loading,
    });
  } else if (activeSub === 'module-card') {
    body = renderSubsectionStub('module-card', { esc, language, moduleId: input.moduleId });
  } else if (activeSub === 'cycles') {
    body = renderProjectCyclesPanel({
      esc,
      language,
      projectKey: input.projectKey,
      lanes: input.lanes,
    });
  } else {
    body = renderSubsectionStub(activeSub, { esc, language });
  }
  return `<div class="ppl-shell" data-project-key="${esc(input.projectKey)}">
    ${header}
    <nav class="ppl-subnav" role="tablist" aria-label="${esc(trProject(language, 'Подразделы проекта', 'Project sections'))}">${subnav}</nav>
    <div class="ppl-panel" role="tabpanel">${body}</div>
  </div>`;
}

/** @deprecated use renderProjectWorkspace */
export function renderPlanLaunchPage(input) {
  return renderProjectWorkspace({ ...input, activeSub: DEFAULT_PROJECT_SUB });
}
