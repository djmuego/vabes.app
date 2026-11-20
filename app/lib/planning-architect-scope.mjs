/** Architect message project scope (W189): single / multi / all connected projects. */

/**
 * @param {string[]} selectedKeys
 * @param {{ key: string, name?: string }[]} allProjects
 */
export function resolveArchitectProjectScope(selectedKeys, allProjects) {
  const catalog = (Array.isArray(allProjects) ? allProjects : [])
    .map((p) => ({ key: String(p.key || '').trim(), name: String(p.name || p.key || '').trim() }))
    .filter((p) => p.key);
  const allKeys = catalog.map((p) => p.key);
  let keys = (Array.isArray(selectedKeys) ? selectedKeys : []).map((k) => String(k).trim()).filter((k) => allKeys.includes(k));
  if (!keys.length && allKeys.length) keys = [allKeys[0]];
  const labels = keys.map((k) => catalog.find((p) => p.key === k)?.name || k);
  const mode =
    allKeys.length > 0 && keys.length >= allKeys.length
      ? 'all'
      : keys.length === 1
        ? 'single'
        : keys.length > 1
          ? 'multi'
          : 'single';
  return { mode, keys, labels, allKeys };
}

/**
 * @param {'ru'|'en'} language
 * @param {{ mode: string, keys: string[], labels: string[] }} scope
 */
export function architectScopePromptLines(language, scope) {
  const lang = language === 'en' ? 'en' : 'ru';
  const listed = scope.labels.join(lang === 'en' ? ', ' : ', ');
  if (scope.mode === 'single') {
    return [
      lang === 'en'
        ? `Scope: ONLY project «${listed}». Do not research or discuss other projects unless the owner explicitly asks.`
        : `Контекст: ТОЛЬКО проект «${listed}». Не изучай и не обсуждай другие проекты, если владелец явно не просит.`,
    ];
  }
  if (scope.mode === 'all') {
    return [
      lang === 'en'
        ? `Scope: ALL connected projects (${listed}). Portfolio-wide visibility: you may read status, plans, and agent threads across these projects; coordinate agents without asking for routine cross-project checks.`
        : `Контекст: ВСЕ подключённые проекты (${listed}). Видимость портфеля: статусы, планы и потоки агентов по этим проектам; координируй агентов без лишних запросов на обычную сверку между проектами.`,
    ];
  }
  return [
    lang === 'en'
      ? `Scope: selected projects (${listed}). Answer for all of them together in one reply.`
      : `Контекст: выбранные проекты (${listed}). Ответь с учётом всех перечисленных в одном сообщении.`,
  ];
}

/**
 * @param {(s: string) => string} esc
 * @param {'ru'|'en'} language
 * @param {{ key: string, name?: string }[]} projects
 * @param {string[]} selectedKeys
 * @param {{ busy?: boolean }} [opts]
 */
export function renderPlanningArchitectScopeHTML(esc, language, projects, selectedKeys, opts = {}) {
  const rows = (Array.isArray(projects) ? projects : []).filter((p) => p && p.key);
  if (!rows.length) return '';
  const selected = new Set(
    (Array.isArray(selectedKeys) ? selectedKeys : []).map((k) => String(k).trim()).filter(Boolean),
  );
  if (!selected.size && rows[0]) selected.add(String(rows[0].key));
  const allOn = rows.every((p) => selected.has(String(p.key)));
  const cap =
    language === 'en' ? 'Projects for the architect' : 'Проекты для архитектора';
  const allLabel = language === 'en' ? 'All (portfolio)' : 'Все (общий вопрос)';
  const hint =
    language === 'en'
      ? 'One project — narrow context; all — cross-project.'
      : 'Один проект — узкий контекст; все — общий вопрос.';
  const items = rows
    .map((p) => {
      const k = String(p.key);
      const on = selected.has(k);
      const name = String(p.name || p.key);
      return `<label class="ppl-architect-scope-chip${on ? ' ppl-architect-scope-chip--on' : ''}"><input type="checkbox" value="${esc(k)}" data-architect-scope-project${on ? ' checked' : ''}${opts.busy ? ' disabled' : ''} /><span>${esc(name)}</span></label>`;
    })
    .join('');
  return `<fieldset class="ppl-architect-scope" data-architect-scope aria-label="${esc(cap)}">
    <legend class="ppl-architect-scope-legend mut">${esc(cap)}</legend>
    <p class="ppl-architect-scope-hint mut">${esc(hint)}</p>
    <div class="ppl-architect-scope-row">
      <label class="ppl-architect-scope-chip ppl-architect-scope-chip--all${allOn ? ' ppl-architect-scope-chip--on' : ''}"><input type="checkbox" data-architect-scope-all${allOn ? ' checked' : ''}${opts.busy ? ' disabled' : ''} /><span>${esc(allLabel)}</span></label>
      ${items}
    </div>
  </fieldset>`;
}
