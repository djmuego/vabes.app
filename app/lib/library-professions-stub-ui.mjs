/**
 * Library professions tab — UI-only stub (LIBRARY-PROFESSIONS-STUB-1111).
 * Mount via index.html feature flag; patches library chrome without index logic duplication.
 */

import { PROFESSION_STUB_ENVELOPE } from './library-professions-stub-envelope.mjs';
import { PLANNING_SUPERHEROES } from './planning-compose-options.mjs';
import { libraryTabOptionsForUi } from './knowledge-catalog-phase01.mjs';

const STYLE_ID = 'library-professions-stub-styles';
const PROFESSIONS_TAB_ID = 'professions';

const DETAIL_TABS = Object.freeze([
  { id: 'overview', ru: 'Обзор', en: 'Overview' },
  { id: 'role', ru: 'Роль', en: 'Role' },
  { id: 'skills', ru: 'Навыки', en: 'Skills' },
  { id: 'knowledge', ru: 'Знания', en: 'Knowledge' },
  { id: 'templates', ru: 'Шаблоны', en: 'Templates' },
  { id: 'exam', ru: 'Экзамен', en: 'Exam' },
  { id: 'apply', ru: 'Применить', en: 'Apply' },
]);

const state = {
  view: 'list',
  professionId: null,
  detailTab: 'overview',
  wizardOpen: false,
  wizardStep: 0,
  applyHeroId: PLANNING_SUPERHEROES[0]?.id || '01-vabes',
};

/** @param {ReturnType<typeof createDeps>} deps */
function tx(deps, ru, en) {
  return deps.lang() === 'en' ? en : ru;
}

function pickLang(obj, lang) {
  return lang === 'en' ? obj.en ?? obj.nameEn : obj.ru ?? obj.nameRu;
}

function ensureStyles() {
  if (globalThis.document?.getElementById(STYLE_ID)) return;
  const style = document.createElement('style');
  style.id = STYLE_ID;
  style.textContent = `
.library-prof-grid{display:grid;gap:12px;grid-template-columns:repeat(auto-fill,minmax(260px,1fr));margin:0 0 14px}
.library-prof-card{cursor:pointer}
.library-prof-card:focus-visible{outline:2px solid var(--brand);outline-offset:3px}
.library-prof-card__meta{display:flex;flex-wrap:wrap;gap:6px;align-items:center;margin-top:8px}
.library-prof-card__counts{font-size:12px;color:var(--mut)}
.library-prof-create{margin:0 0 18px}
.library-prof-detail__head{display:flex;flex-wrap:wrap;gap:10px;align-items:center;margin:0 0 12px}
.library-prof-detail-tabs{display:flex;flex-wrap:wrap;gap:6px;margin:0 0 14px}
.library-prof-detail-tabs [role=tab]{border:1px solid var(--line);background:var(--card2);color:var(--ink);border-radius:10px;padding:6px 12px;font:12px/1.2 var(--sans);cursor:pointer}
.library-prof-detail-tabs [role=tab][aria-selected=true]{border-color:var(--brand);color:var(--brand);background:var(--card)}
.library-prof-level-strip{display:flex;flex-wrap:wrap;gap:8px;margin:12px 0 0}
.library-prof-level-strip [data-level]{border:1px solid var(--line);border-radius:10px;padding:8px 12px;font-size:12px;min-width:88px;text-align:center;background:var(--card2)}
.library-prof-level-strip [data-level][data-frozen=true]{opacity:.7;border-style:dashed}
.library-prof-table{width:100%;border-collapse:collapse;font-size:12px;margin:10px 0 0}
.library-prof-table th,.library-prof-table td{border-bottom:1px solid var(--line);padding:8px 6px;text-align:left}
.library-prof-table th{color:var(--mut);font-weight:550}
.library-prof-disclaimer{border-left:3px solid var(--brand);padding:8px 12px;margin:12px 0 0;background:var(--card2);font-size:12px}
.library-prof-wizard-steps{display:flex;flex-wrap:wrap;gap:6px;margin:0 0 14px}
.library-prof-wizard-steps span{border:1px solid var(--line);border-radius:999px;padding:4px 10px;font-size:11px;color:var(--mut)}
.library-prof-wizard-steps span[data-active=true]{border-color:var(--brand);color:var(--brand)}
.library-prof-apply-preview{border:1px solid var(--line);border-radius:12px;padding:12px;margin:12px 0 0;background:var(--card2);font-size:12px}
@media (max-width: 420px){.library-prof-grid{grid-template-columns:1fr}}
`;
  document.head.append(style);
}

/**
 * @param {{
 *   lang: () => 'ru' | 'en',
 *   $: (id: string) => HTMLElement | null,
 *   esc: (s: string) => string,
 *   getLibUi: () => { tab: string, chip: string, catalog: unknown },
 * }} deps
 */
export function registerLibraryProfessionsStub(deps) {
  ensureStyles();
  const panel = deps.$('libraryPanelProfessions');
  if (!panel) return;

  globalThis.VabesLibraryProfessionsStub = {
    onChrome() {
      syncProfessionsTab(deps);
      syncPanelVisibility(deps);
    },
    onPage() {
      if (deps.getLibUi().tab === PROFESSIONS_TAB_ID) renderProfessionsView(deps, panel);
    },
  };

  document.addEventListener('click', (e) => {
    if (!panel.contains(e.target)) return;
    handlePanelClick(e, deps, panel);
  });

  panel.addEventListener('change', (e) => {
    const sel = e.target.closest?.('select[data-prof-apply-hero]');
    if (!sel) return;
    state.applyHeroId = sel.value;
    const preview = panel.querySelector('[data-prof-apply-preview]');
    const prof = PROFESSION_STUB_ENVELOPE.professions.find((p) => p.id === state.professionId);
    if (preview && prof) preview.textContent = buildApplyPreview(deps, prof);
  });

  panel.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter') return;
    const card = e.target.closest?.('.library-prof-card[data-prof-action="open-detail"]');
    if (!card) return;
    e.preventDefault();
    state.view = 'detail';
    state.professionId = card.dataset.professionId || null;
    state.detailTab = 'overview';
    renderProfessionsView(deps, panel);
  });
}

function syncProfessionsTab(deps) {
  const tabs = deps.$('libraryTabList');
  if (!tabs) return;
  const lang = deps.lang();
  const options = libraryTabOptionsForUi(lang);
  const desired = options.map((t) => t.id);
  const current = [...tabs.querySelectorAll('[data-library-tab]')].map((el) => el.dataset.libraryTab);
  if (current.join('|') === desired.join('|')) {
    tabs.querySelectorAll('[data-library-tab]').forEach((btn) => {
      const id = btn.dataset.libraryTab;
      btn.setAttribute('aria-selected', id === deps.getLibUi().tab ? 'true' : 'false');
      btn.tabIndex = id === deps.getLibUi().tab ? 0 : -1;
    });
    return;
  }
  tabs.replaceChildren(
    ...options.map((t) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.setAttribute('role', 'tab');
      b.dataset.libraryTab = t.id;
      b.textContent = t.label;
      b.setAttribute('aria-selected', t.id === deps.getLibUi().tab ? 'true' : 'false');
      b.tabIndex = t.id === deps.getLibUi().tab ? 0 : -1;
      return b;
    }),
  );
}

function syncPanelVisibility(deps) {
  const ui = deps.getLibUi();
  const isProf = ui.tab === PROFESSIONS_TAB_ID;
  const catalog = deps.$('libraryPanelCatalog');
  const stacks = deps.$('libraryPanelStacks');
  const chips = deps.$('libraryChipList');
  const prof = deps.$('libraryPanelProfessions');
  if (catalog) catalog.hidden = isProf || ui.tab === 'stacks';
  if (stacks) stacks.hidden = ui.tab !== 'stacks';
  if (prof) prof.hidden = !isProf;
  if (chips) chips.hidden = isProf;
  if (isProf) {
    const companion = deps.$('stackLibraryCompanion');
    const host = deps.$('stackLibraryHost');
    companion?.replaceChildren();
    host?.replaceChildren();
  }
}

function levelBadge(deps, levelKey) {
  const labels = PROFESSION_STUB_ENVELOPE.levelLabels[levelKey];
  if (!labels) return '—';
  return pickLang(labels, deps.lang());
}

function renderProfessionsView(deps, panel) {
  if (state.wizardOpen) {
    panel.replaceChildren(renderWizard(deps));
    return;
  }
  if (state.view === 'detail' && state.professionId) {
    panel.replaceChildren(renderDetail(deps, state.professionId));
    return;
  }
  panel.replaceChildren(renderList(deps));
}

function renderList(deps) {
  const lang = deps.lang();
  const frag = document.createDocumentFragment();
  const createRow = document.createElement('div');
  createRow.className = 'library-prof-create';
  const createBtn = document.createElement('button');
  createBtn.type = 'button';
  createBtn.className = 'btn';
  createBtn.dataset.profAction = 'open-wizard';
  createBtn.textContent = tx(deps, 'Создать профессию', 'Create profession');
  createRow.append(createBtn);
  frag.append(createRow);

  const grid = document.createElement('div');
  grid.className = 'library-prof-grid';
  for (const prof of PROFESSION_STUB_ENVELOPE.professions) {
    const card = document.createElement('article');
    card.className = 'settings-card library-prof-card';
    card.tabIndex = 0;
    card.dataset.profAction = 'open-detail';
    card.dataset.professionId = prof.id;
    const name = lang === 'en' ? prof.nameEn : prof.nameRu;
    const purpose = lang === 'en' ? prof.purposeEn : prof.purposeRu;
    const counts = lang === 'en' ? prof.countsLabelEn : prof.countsLabelRu;
    const statusChip = lang === 'en' ? prof.statusChipEn : prof.statusChipRu;
    card.innerHTML =
      `<div class="settings-card-head"><h2>${deps.esc(name)}</h2><span class="settings-badge">${deps.esc(levelBadge(deps, prof.level))}</span></div>`
      + `<p class="settings-note">${deps.esc(purpose)}</p>`
      + `<div class="library-prof-card__meta"><span class="settings-badge">${deps.esc(statusChip)}</span>`
      + `<span class="library-prof-card__counts">${deps.esc(tx(deps, 'Счётчики', 'Counts'))}: ${deps.esc(counts)}</span></div>`;
    grid.append(card);
  }
  frag.append(grid);
  const note = document.createElement('p');
  note.className = 'settings-note';
  note.textContent = tx(deps, 'Все записи помечены stub: данные не сохраняются.', 'All records are stub: nothing is saved.');
  frag.append(note);
  return frag;
}

function renderDetail(deps, professionId) {
  const prof = PROFESSION_STUB_ENVELOPE.professions.find((p) => p.id === professionId);
  if (!prof) return document.createTextNode('');
  const lang = deps.lang();
  const wrap = document.createElement('div');
  wrap.className = 'library-prof-detail';
  const head = document.createElement('div');
  head.className = 'library-prof-detail__head';
  const back = document.createElement('button');
  back.type = 'button';
  back.className = 'btn';
  back.dataset.profAction = 'back-list';
  back.textContent = tx(deps, 'К списку', 'Back to list');
  const title = document.createElement('h2');
  title.textContent = lang === 'en' ? prof.nameEn : prof.nameRu;
  head.append(back, title);
  wrap.append(head);

  const tabs = document.createElement('div');
  tabs.className = 'library-prof-detail-tabs';
  tabs.setAttribute('role', 'tablist');
  tabs.setAttribute('aria-label', tx(deps, 'Раздел профессии', 'Profession sections'));
  for (const tab of DETAIL_TABS) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.setAttribute('role', 'tab');
    btn.dataset.profDetailTab = tab.id;
    btn.textContent = lang === 'en' ? tab.en : tab.ru;
    btn.setAttribute('aria-selected', tab.id === state.detailTab ? 'true' : 'false');
    tabs.append(btn);
  }
  wrap.append(tabs);

  const body = document.createElement('div');
  body.dataset.profDetailBody = '1';
  body.append(renderDetailPane(deps, prof, state.detailTab));
  wrap.append(body);
  return wrap;
}

function renderDetailPane(deps, prof, tabId) {
  const lang = deps.lang();
  const pane = document.createElement('section');
  pane.className = 'settings-card settings-wide';
  if (tabId === 'overview') {
    const h = document.createElement('h3');
    h.textContent = tx(deps, 'Уровни обучения', 'Training levels');
    pane.append(h);
    const strip = document.createElement('div');
    strip.className = 'library-prof-level-strip';
    for (const row of PROFESSION_STUB_ENVELOPE.trainingLevels) {
      const chip = document.createElement('div');
      chip.dataset.level = String(row.id);
      chip.dataset.frozen = row.frozen ? 'true' : 'false';
      chip.textContent = `${row.id}. ${lang === 'en' ? row.en : row.ru}${row.frozen ? (lang === 'en' ? ' · frozen' : ' · заморожен') : ''}`;
      strip.append(chip);
    }
    pane.append(strip);
    const note = document.createElement('p');
    note.className = 'settings-note';
    note.textContent = tx(
      deps,
      'Уровень 3 заморожен до подключения экзамена и циклов.',
      'Level 3 stays frozen until exam and cycles are wired.',
    );
    pane.append(note);
    return pane;
  }
  if (tabId === 'role') {
    const template = lang === 'en' ? PROFESSION_STUB_ENVELOPE.rolePreviewTemplateEn : PROFESSION_STUB_ENVELOPE.rolePreviewTemplateRu;
    const name = lang === 'en' ? prof.nameEn : prof.nameRu;
    const preview = document.createElement('p');
    preview.className = 'settings-note';
    preview.textContent = template.replace('{profession}', name);
    pane.append(preview);
    const bTitle = document.createElement('h3');
    bTitle.textContent = tx(deps, 'Границы', 'Boundaries');
    pane.append(bTitle);
    const list = document.createElement('ul');
    list.className = 'settings-note';
    const items = lang === 'en' ? PROFESSION_STUB_ENVELOPE.boundariesEn : PROFESSION_STUB_ENVELOPE.boundariesRu;
    for (const line of items) {
      const li = document.createElement('li');
      li.textContent = line;
      list.append(li);
    }
    pane.append(list);
    if (prof.sensitiveDomain) {
      const disc = PROFESSION_STUB_ENVELOPE.disclaimers[prof.sensitiveDomain];
      if (disc) {
        const box = document.createElement('div');
        box.className = 'library-prof-disclaimer';
        box.textContent = lang === 'en' ? disc.en : disc.ru;
        pane.append(box);
      }
    }
    return pane;
  }
  if (tabId === 'knowledge') {
    const table = document.createElement('table');
    table.className = 'library-prof-table';
    const thead = document.createElement('thead');
    const trh = document.createElement('tr');
    for (const col of PROFESSION_STUB_ENVELOPE.knowledgeColumns) {
      const th = document.createElement('th');
      th.textContent = lang === 'en' ? col.en : col.ru;
      trh.append(th);
    }
    thead.append(trh);
    table.append(thead);
    const tbody = document.createElement('tbody');
    const empty = document.createElement('tr');
    const td = document.createElement('td');
    td.colSpan = PROFESSION_STUB_ENVELOPE.knowledgeColumns.length;
    td.textContent = tx(deps, 'Нет данных', 'No data');
    empty.append(td);
    tbody.append(empty);
    table.append(tbody);
    pane.append(table);
    const add = document.createElement('button');
    add.type = 'button';
    add.className = 'btn';
    add.disabled = true;
    add.title = tx(deps, 'Доступно после подключения источников', 'Available after sources are wired');
    add.textContent = tx(deps, 'Добавить источник', 'Add source');
    pane.append(add);
    return pane;
  }
  if (tabId === 'exam') {
    const empty = document.createElement('p');
    empty.className = 'settings-note';
    empty.textContent = tx(deps, 'Эталонные задачи: нет данных.', 'Reference tasks: no data.');
    pane.append(empty);
    const explain = document.createElement('p');
    explain.className = 'settings-note';
    explain.textContent =
      lang === 'en' ? PROFESSION_STUB_ENVELOPE.examLevelsExplainEn : PROFESSION_STUB_ENVELOPE.examLevelsExplainRu;
    pane.append(explain);
    const run = document.createElement('button');
    run.type = 'button';
    run.className = 'btn pri';
    run.disabled = true;
    run.title = tx(deps, 'Экзамен подключится вместе с циклами', 'Exam will wire with cycles');
    run.textContent = tx(deps, 'Запустить экзамен', 'Run exam');
    pane.append(run);
    return pane;
  }
  if (tabId === 'apply') {
    const heroLabel = document.createElement('label');
    heroLabel.className = 'settings-row';
    const span = document.createElement('span');
    span.textContent = tx(deps, 'Герой', 'Hero');
    const select = document.createElement('select');
    select.dataset.profApplyHero = '1';
    for (const hero of PLANNING_SUPERHEROES) {
      const opt = document.createElement('option');
      opt.value = hero.id;
      opt.textContent = lang === 'en' ? hero.nameEn : hero.nameRu;
      if (hero.id === state.applyHeroId) opt.selected = true;
      select.append(opt);
    }
    heroLabel.append(span, select);
    pane.append(heroLabel);
    const preview = document.createElement('div');
    preview.className = 'library-prof-apply-preview';
    preview.dataset.profApplyPreview = '1';
    preview.textContent = buildApplyPreview(deps, prof);
    pane.append(preview);
    const apply = document.createElement('button');
    apply.type = 'button';
    apply.className = 'btn pri';
    apply.disabled = true;
    apply.title = tx(deps, 'Применение недоступно в заглушке', 'Apply is disabled in this stub');
    apply.textContent = tx(deps, 'Применить профессию', 'Apply profession');
    pane.append(apply);
    return pane;
  }
  const stub = document.createElement('p');
  stub.className = 'settings-note';
  stub.textContent = tx(deps, 'Раздел в заглушке: нет данных.', 'Stub section: no data.');
  pane.append(stub);
  return pane;
}

function buildApplyPreview(deps, prof) {
  const lang = deps.lang();
  const hero = PLANNING_SUPERHEROES.find((h) => h.id === state.applyHeroId);
  const heroName = hero ? (lang === 'en' ? hero.nameEn : hero.nameRu) : '—';
  const profName = lang === 'en' ? prof.nameEn : prof.nameRu;
  return tx(
    deps,
    `Предпросмотр: герой ${heroName} получит роль «${profName}» без сохранения и без запуска цикла.`,
    `Preview: hero ${heroName} would take the “${profName}” role with no save and no cycle start.`,
  );
}

function renderWizard(deps) {
  const lang = deps.lang();
  const wrap = document.createElement('div');
  wrap.className = 'settings-card settings-wide';
  const head = document.createElement('div');
  head.className = 'library-prof-detail__head';
  const cancel = document.createElement('button');
  cancel.type = 'button';
  cancel.className = 'btn';
  cancel.dataset.profAction = 'wizard-close';
  cancel.textContent = tx(deps, 'Отмена', 'Cancel');
  const title = document.createElement('h2');
  title.textContent = tx(deps, 'Создать профессию', 'Create profession');
  head.append(cancel, title);
  wrap.append(head);

  const steps = document.createElement('div');
  steps.className = 'library-prof-wizard-steps';
  PROFESSION_STUB_ENVELOPE.wizardSteps.forEach((step, index) => {
    const chip = document.createElement('span');
    chip.dataset.active = index === state.wizardStep ? 'true' : 'false';
    chip.textContent = `${index + 1}. ${lang === 'en' ? step.en : step.ru}`;
    steps.append(chip);
  });
  wrap.append(steps);

  const body = document.createElement('p');
  body.className = 'settings-note';
  body.textContent = tx(
    deps,
    'Шаг мастера только для предпросмотра. Поля не сохраняются.',
    'Wizard step is preview-only. Fields are not saved.',
  );
  wrap.append(body);

  const nav = document.createElement('div');
  nav.style.display = 'flex';
  nav.style.flexWrap = 'wrap';
  nav.style.gap = '8px';
  const prev = document.createElement('button');
  prev.type = 'button';
  prev.className = 'btn';
  prev.dataset.profAction = 'wizard-prev';
  prev.disabled = state.wizardStep <= 0;
  prev.textContent = tx(deps, 'Назад', 'Back');
  const next = document.createElement('button');
  next.type = 'button';
  next.className = 'btn';
  next.dataset.profAction = 'wizard-next';
  next.disabled = state.wizardStep >= PROFESSION_STUB_ENVELOPE.wizardSteps.length - 1;
  next.textContent = tx(deps, 'Далее', 'Next');
  const save = document.createElement('button');
  save.type = 'button';
  save.className = 'btn pri';
  save.disabled = true;
  save.title = tx(deps, 'Сохранение отключено в заглушке', 'Save is disabled in this stub');
  save.textContent = tx(deps, 'Сохранить', 'Save');
  nav.append(prev, next, save);
  wrap.append(nav);
  return wrap;
}

function handlePanelClick(e, deps, panel) {
  const target = e.target.closest?.('[data-prof-action],[data-prof-detail-tab],[data-prof-apply-hero]');
  if (!target) return;
  if (target.dataset.profAction === 'open-wizard') {
    state.wizardOpen = true;
    state.wizardStep = 0;
    renderProfessionsView(deps, panel);
    return;
  }
  if (target.dataset.profAction === 'wizard-close') {
    state.wizardOpen = false;
    renderProfessionsView(deps, panel);
    return;
  }
  if (target.dataset.profAction === 'wizard-prev') {
    state.wizardStep = Math.max(0, state.wizardStep - 1);
    renderProfessionsView(deps, panel);
    return;
  }
  if (target.dataset.profAction === 'wizard-next') {
    state.wizardStep = Math.min(PROFESSION_STUB_ENVELOPE.wizardSteps.length - 1, state.wizardStep + 1);
    renderProfessionsView(deps, panel);
    return;
  }
  if (target.dataset.profAction === 'back-list') {
    state.view = 'list';
    state.professionId = null;
    state.detailTab = 'overview';
    renderProfessionsView(deps, panel);
    return;
  }
  if (target.dataset.profAction === 'open-detail') {
    state.view = 'detail';
    state.professionId = target.dataset.professionId || null;
    state.detailTab = 'overview';
    renderProfessionsView(deps, panel);
    return;
  }
  const tab = target.closest?.('[data-prof-detail-tab]');
  if (tab) {
    state.detailTab = tab.dataset.profDetailTab || 'overview';
    renderProfessionsView(deps, panel);
    return;
  }
  const heroSel = target.closest?.('select[data-prof-apply-hero]');
  if (heroSel) {
    state.applyHeroId = heroSel.value;
    const preview = panel.querySelector('[data-prof-apply-preview]');
    const prof = PROFESSION_STUB_ENVELOPE.professions.find((p) => p.id === state.professionId);
    if (preview && prof) preview.textContent = buildApplyPreview(deps, prof);
  }
}

export { PROFESSIONS_TAB_ID, PROFESSION_STUB_ENVELOPE };
