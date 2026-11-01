/* Read-only overview disclosure. Existing project actions retain their nodes and handlers. */
(() => {
  'use strict';
  const STORAGE_KEY = 'tb6.overview.collapsedProjects';
  const STYLE_ID = 'vabes-overview-collapse-style';
  const states = new WeakMap();
  let nextId = 0;
  const tr = (language, ru, en) => language === 'en' ? en : ru;

  function stateFor(doc) {
    if (states.has(doc)) return states.get(doc);
    const state = {collapsed:new Set(), serialized:null};
    try {
      const raw = doc.defaultView?.localStorage?.getItem(STORAGE_KEY);
      const saved = raw ? JSON.parse(raw) : [];
      if (Array.isArray(saved)) for (const key of saved) if (typeof key === 'string' && key) state.collapsed.add(key);
      state.serialized = JSON.stringify([...state.collapsed].sort());
    } catch {}
    states.set(doc, state);
    return state;
  }

  function persist(doc, state) {
    const serialized = JSON.stringify([...state.collapsed].sort());
    if (serialized === state.serialized) return;
    try { doc.defaultView?.localStorage?.setItem(STORAGE_KEY, serialized); } catch {}
    state.serialized = serialized;
  }

  function installStyle(doc) {
    if (doc.getElementById(STYLE_ID)) return;
    const style = doc.createElement('style');
    style.id = STYLE_ID;
    style.textContent = `
      .voc-summary{display:grid;grid-template-columns:minmax(0,1fr) auto 38px;align-items:center;gap:16px;min-width:0}
      .voc-summary h2{margin:0;font-size:18px;line-height:1.4;font-weight:550;letter-spacing:-.025em;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
      .voc-status{display:inline-flex;align-items:center;gap:7px;min-width:0;color:var(--mut);font-size:11px;line-height:1.5;white-space:nowrap}
      .voc-status::before{content:'';width:6px;height:6px;border-radius:50%;flex:none;background:var(--dim)}
      .voc-status[data-tone=green]::before{background:var(--ok)}.voc-status[data-tone=red]::before{background:var(--bad)}.voc-status[data-tone=amber]::before{background:var(--warn)}
      .voc-toggle{display:grid;place-items:center;width:38px;height:38px;min-height:38px;padding:8px;flex:none;color:var(--mut);border:1px solid var(--line);border-radius:9px;background:transparent;cursor:pointer}
      .voc-toggle:hover{color:var(--ink);background:var(--card2);border-color:var(--line2)}.voc-toggle:focus-visible{outline:2px solid var(--brand,var(--ink));outline-offset:3px}
      .voc-toggle svg{width:16px;height:16px;transition:transform .16s}.voc-toggle[aria-expanded=true] svg{transform:rotate(180deg)}
      .voc-details{margin-top:18px}.voc-details[hidden]{display:none!important}.voc-details .project-head{margin-bottom:18px}.voc-details .project-description:first-child{margin-top:0}
      .ovp.voc-collapsed{padding:12px 18px;margin-bottom:12px}.voc-collapsed .voc-summary h2{font-size:16px}
      @media(max-width:600px){.voc-summary{grid-template-columns:minmax(0,1fr) 38px;gap:3px 12px}.voc-summary h2{font-size:16px}.voc-status{grid-column:1;grid-row:2;white-space:normal;overflow-wrap:anywhere}.voc-toggle{grid-column:2;grid-row:1/3}.ovp.voc-collapsed{padding:12px 14px}.voc-details{margin-top:16px}}
      @media(prefers-reduced-motion:reduce){.voc-toggle svg{transition:none}}
      @media print{.voc-toggle{display:none}.voc-details[hidden]{display:block!important}}
    `;
    doc.head.appendChild(style);
  }

  function statusFor(section, project, language) {
    const power = section.querySelector('.project-controls [data-pw]');
    const tone = ['red','amber','green','gray'].find(value => power?.classList.contains('g-' + value)) || 'gray';
    const labels = {
      red:tr(language,'Есть проблема','Needs attention'),
      amber:tr(language,'Частично включены','Partly enabled'),
      green:tr(language,'Включены','Enabled'),
      gray:power ? tr(language,'Выключены','Stopped') : tr(language,'Нет статуса','No status')
    };
    const count = power?.querySelector('.cnt')?.textContent?.match(/(\d+)\D+(\d+)/);
    const blocker = Boolean(project?.status?.blocker);
    const text = labels[tone] + (count ? ' · ' + count[1] + '/' + count[2] : '') + (blocker ? tr(language,' · блокер',' · blocker') : '');
    return {text, tone:blocker && tone !== 'red' ? 'amber' : tone};
  }

  function decorate(container, projects = [], language = 'ru') {
    const doc = container?.ownerDocument;
    if (!doc) return;
    installStyle(doc);
    const state = stateFor(doc);
    const entries = new Map((Array.isArray(projects) ? projects : []).filter(project => project?.key != null).map(project => [String(project.key), project]));
    const sections = Array.from(container.querySelectorAll('[data-overview-project]'));
    const liveKeys = new Set(sections.map(section => section.getAttribute('data-overview-project')).filter(Boolean));
    for (const key of state.collapsed) if (!liveKeys.has(key)) state.collapsed.delete(key);
    persist(doc, state);

    for (const section of sections) {
      const key = section.getAttribute('data-overview-project');
      if (!key) continue;
      const project = entries.get(key);
      const status = statusFor(section, project, language);
      let summary = section.querySelector('.voc-summary');
      let details = section.querySelector('.voc-details');
      if (!summary) {
        const heading = section.querySelector('.project-identity h2');
        if (!heading) continue;
        details = doc.createElement('div');
        details.className = 'voc-details';
        details.id = 'vabes-overview-details-' + (++nextId);
        for (const child of Array.from(section.childNodes)) details.appendChild(child);
        summary = doc.createElement('div');
        summary.className = 'voc-summary';
        summary.setAttribute('data-user-content', '');
        summary.appendChild(heading);
        const compact = doc.createElement('span');
        compact.className = 'voc-status';
        summary.appendChild(compact);
        const toggle = doc.createElement('button');
        toggle.type = 'button';
        toggle.className = 'voc-toggle';
        toggle.setAttribute('aria-controls', details.id);
        toggle.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>';
        summary.appendChild(toggle);
        section.appendChild(summary);
        section.appendChild(details);
        toggle.addEventListener('click', event => {
          event.stopPropagation();
          if (state.collapsed.has(key)) state.collapsed.delete(key); else state.collapsed.add(key);
          persist(doc, state);
          apply(section, key, state, language);
        });
      }
      // Refresh metadata on every render, including repeated decoration without replacing the DOM.
      summary.setAttribute('data-language', language === 'en' ? 'en' : 'ru');
      const title = summary.querySelector('h2');
      title.title = title.textContent;
      const compact = summary.querySelector('.voc-status');
      compact.textContent = status.text;
      compact.setAttribute('data-tone', status.tone);
      apply(section, key, state, language);
    }
  }

  function apply(section, key, state, language) {
    const collapsed = state.collapsed.has(key);
    const details = section.querySelector('.voc-details');
    const toggle = section.querySelector('.voc-toggle');
    if (!details || !toggle) return;
    // Use the latest language even when a previously decorated element receives new labels.
    language = section.querySelector('.voc-summary')?.getAttribute('data-language') || language;
    details.hidden = collapsed;
    section.classList.toggle('voc-collapsed', collapsed);
    toggle.setAttribute('aria-expanded', String(!collapsed));
    const name = section.querySelector('.voc-summary h2')?.textContent || key;
    const label = tr(language, collapsed ? 'Развернуть проект ' : 'Свернуть проект ', collapsed ? 'Expand project ' : 'Collapse project ') + name;
    toggle.setAttribute('aria-label', label);
    toggle.title = label;
  }

  globalThis.VabesOverviewCollapse = Object.freeze({decorate});
})();
