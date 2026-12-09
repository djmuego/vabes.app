// HERDR-CHAT-1: the "Агенты" tab of the Chats workspace — Herdr agents as chat threads with their Vabes character.
// Reads /api/status (herdr.agents) and GET /api/herdr/pane; sends only through the HERDR-2 `herdr-prompt` action.
(() => {
  'use strict';
  const STATE = { working: ['работает', 'working'], blocked: ['ждёт ответа', 'needs reply'], done: ['готово', 'done'], idle: ['свободен', 'idle'], unknown: ['не определено', 'unknown'] };
  const AGENT = { claude: 'Claude Code', codex: 'Codex', hermes: 'Hermes', cursor: 'Cursor', agy: 'Antigravity', antigravity: 'Antigravity', grok: 'Grok', gemini: 'Gemini' };
  const PROMPT = /^\s*(>|❯|›|\$ |PS [A-Za-z]:\\[^>]*>)/;
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const tr = (lang, ru, en) => (lang === 'en' ? en : ru);

  function agentRows(status, heroFor, characters = []) {
    const lanes = Array.isArray(status?.lanes) ? status.lanes : [];
    return (status?.herdr?.agents || []).map((a) => {
      const lane = a.lane == null ? null : lanes.find((l) => l.n === a.lane) || null;
      const heroId = lane?.key ? heroFor(lane.key) : null;
      const hero = heroId ? characters.find((c) => c.id === heroId) : null;
      return { pane: a.pane, agent: AGENT[a.agent] || a.agent || 'Агент', state: STATE[a.state] ? a.state : 'unknown', lane: lane?.n ?? null, laneName: lane?.lane || '', project: lane?.key || '', heroId, heroName: hero ? hero.nameRu : '', heroNameEn: hero ? hero.nameEn : '' };
    });
  }

  // Disabled composer reason, or '' when sending is possible (the server re-checks every guard).
  function composeBlock(status, row, lang) {
    if (!row) return tr(lang, 'Выбери агента слева.', 'Pick an agent on the left.');
    if (status?.herdr?.write !== true) return tr(lang, 'Отправка в Herdr выключена (lanes.json → herdr.write).', 'Sending to Herdr is off (lanes.json → herdr.write).');
    if (row.lane == null) return tr(lang, 'Отправка — только агентам циклов.', 'Sending works for cycle agents only.');
    return '';
  }

  function listHTML(rows, selected, lang) {
    return rows.map((r) => {
      const avatar = r.heroId ? `<span class="ppl-session-avatar" data-hero-id="${esc(r.heroId)}" aria-hidden="true"></span>` : `<span class="ppl-session-avatar herdr-agents-neutral" aria-hidden="true">${esc(r.agent.slice(0, 1))}</span>`;
      const name = (lang === 'en' ? r.heroNameEn : r.heroName) || r.agent;
      const sub = [r.heroId ? r.agent : '', r.lane != null ? `№${r.lane}${r.laneName ? ' ' + r.laneName : ''}` : tr(lang, 'вне циклов', 'outside cycles'), r.pane].filter(Boolean).join(' · ');
      return `<li><button type="button" class="herdr-agents-row" data-herdr-agent="${esc(r.pane)}" aria-pressed="${r.pane === selected}">${avatar}<span class="herdr-agents-who"><span class="herdr-agents-top"><span class="herdr-agents-name">${esc(name)}</span><span class="chats-vsc-ws-state chats-vsc-ws-state--${r.state}">${esc(tr(lang, ...STATE[r.state]))}</span></span><span class="herdr-agents-sub" title="${esc(sub)}">${esc(sub)}</span></span></button></li>`;
    }).join('');
  }

  // Pane rows as chat turns: blank lines split turns; a turn that starts at a shell or agent prompt is the owner's side.
  function transcriptHTML(lines) {
    const turns = [];
    for (const line of lines) {
      if (!line.trim()) { if (turns.length && turns[turns.length - 1].rows.length) turns.push({ rows: [] }); continue; }
      if (!turns.length || (PROMPT.test(line) && turns[turns.length - 1].rows.length)) turns.push({ rows: [] });
      const t = turns[turns.length - 1];
      if (!t.rows.length) t.user = PROMPT.test(line);
      t.rows.push(line);
    }
    return turns.filter((t) => t.rows.length).map((t) => `<div class="ppl-planning-msg-row ppl-planning-msg-row--${t.user ? 'user' : 'assistant'}"><div class="ppl-planning-msg"><pre class="herdr-agents-text">${esc(t.rows.join('\n'))}</pre></div></div>`).join('');
  }

  const CSS = `[data-chats-agents]{height:100%}
.herdr-agents{display:grid;grid-template-columns:minmax(200px,32%) minmax(0,1fr);gap:12px;height:100%;min-height:0}
.herdr-agents-list{list-style:none;margin:0;padding:0;overflow:auto;display:flex;flex-direction:column;gap:4px}
.herdr-agents-row{width:100%;display:grid;grid-template-columns:28px minmax(0,1fr);align-items:center;gap:8px;padding:8px;border:1px solid transparent;border-radius:10px;background:none;color:var(--ink);font:inherit;text-align:left;cursor:pointer}
.herdr-agents-row:hover,.herdr-agents-row[aria-pressed="true"]{background:var(--card);border-color:var(--line)}
.herdr-agents-row .ppl-session-avatar{width:28px;height:28px}
.herdr-agents-neutral{display:grid;place-items:center;border-radius:50%;background:var(--line);color:var(--mut);font-weight:600}
.herdr-agents-who{display:flex;flex-direction:column;gap:2px;min-width:0}
.herdr-agents-top{display:flex;align-items:baseline;justify-content:space-between;gap:8px;min-width:0}
.herdr-agents-row .chats-vsc-ws-state{flex:none;font-size:11px}
.herdr-agents-row .chats-vsc-ws-state--blocked{color:var(--warn,#dcae45)}
.herdr-agents-name{font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.herdr-agents-sub{color:var(--mut);font-size:11px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.herdr-agents-thread{display:flex;flex-direction:column;min-height:0;gap:8px}
.herdr-agents-head{display:flex;align-items:center;justify-content:space-between;gap:8px}
.herdr-agents-feed{flex:1;min-height:0;overflow:auto;display:flex;flex-direction:column;gap:6px}
.herdr-agents-text{margin:0;white-space:pre-wrap;word-break:break-word;font:12px/1.45 var(--mono)}
.herdr-agents-compose{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:8px;align-items:end}
.herdr-agents-compose textarea{width:100%;box-sizing:border-box;resize:vertical;min-height:40px;font:inherit}
.herdr-agents-compose .herdr-agents-note{grid-column:1/-1}
.herdr-agents-note{margin:0;color:var(--mut)}`;

  let view = null; // { host, pane, lines, timer, draft, ctx }
  const state = { pane: '', draft: new Map() };

  function mount(host, lang) {
    if (!document.getElementById('herdr-agents-css')) { const s = document.createElement('style'); s.id = 'herdr-agents-css'; s.textContent = CSS; document.head.append(s); }
    host.innerHTML = `<div class="herdr-agents"><ul class="herdr-agents-list" data-herdr-list aria-label="${esc(tr(lang, 'Агенты Herdr', 'Herdr agents'))}"></ul><section class="herdr-agents-thread"><div class="herdr-agents-head"><p class="herdr-agents-note" data-herdr-note role="status"></p><button type="button" class="btn" data-herdr-terminal>${esc(tr(lang, 'Открыть терминал', 'Open terminal'))}</button></div><div class="herdr-agents-feed" data-herdr-feed aria-live="polite"></div><form class="herdr-agents-compose" data-herdr-compose><textarea rows="2" maxlength="4000" aria-label="${esc(tr(lang, 'Сообщение агенту', 'Message to the agent'))}"></textarea><button type="submit" class="btn">${esc(tr(lang, 'Отправить', 'Send'))}</button><p class="herdr-agents-note" data-herdr-reason></p></form></section></div>`;
    host.addEventListener('click', (e) => {
      const row = e.target.closest('[data-herdr-agent]');
      if (row) { state.pane = row.dataset.herdrAgent; view.lines = null; refresh(); void poll(); return; }
      if (e.target.closest('[data-herdr-terminal]')) view.ctx.openTerminal?.();
    });
    host.querySelector('textarea').addEventListener('input', (e) => state.draft.set(state.pane, e.target.value));
    host.querySelector('[data-herdr-compose]').addEventListener('submit', async (e) => {
      e.preventDefault();
      const area = e.target.querySelector('textarea'), text = area.value.trim(), row = view.rows.find((r) => r.pane === state.pane);
      if (!text || !row || composeBlock(view.ctx.status, row, view.ctx.language)) return;
      const r = await view.ctx.send(row.lane, text);
      if (r != null && !/^Ошибка/.test(r)) { area.value = ''; state.draft.delete(state.pane); }
    });
  }

  function refresh() {
    const { host, ctx } = view, lang = ctx.language;
    const h = ctx.status?.herdr;
    view.rows = agentRows(ctx.status, ctx.heroFor, globalThis.VabesTeamArt?.characters || []);
    if (!view.rows.some((r) => r.pane === state.pane)) state.pane = view.rows[0]?.pane || '';
    const list = host.querySelector('[data-herdr-list]'), html = listHTML(view.rows, state.pane, lang);
    if (list.dataset.sig !== html) { list.innerHTML = html; list.dataset.sig = html; ctx.hydrate?.(); }
    const empty = !h ? tr(lang, 'Herdr не подключён к табло.', 'Herdr is not connected to the board.')
      : h.state === 'unavailable' ? tr(lang, 'Нет связи с Herdr — агенты не видны.', 'No connection to Herdr — agents are not visible.')
        : view.rows.length ? '' : tr(lang, 'В Herdr сейчас нет агентов.', 'No agents in Herdr right now.');
    if (empty) host.querySelector('[data-herdr-feed]').innerHTML = '';
    host.querySelector('[data-herdr-note]').textContent = empty || (view.error ? view.error : '');
    const row = view.rows.find((r) => r.pane === state.pane), reason = composeBlock(ctx.status, row, lang);
    host.querySelector('[data-herdr-compose]').hidden = !row; // no agent to answer -> no reply box, only the note above
    const area = host.querySelector('textarea');
    area.disabled = !!reason; host.querySelector('[data-herdr-compose] button').disabled = !!reason;
    if (document.activeElement !== area) area.value = state.draft.get(state.pane) || '';
    host.querySelector('[data-herdr-reason]').textContent = reason;
  }

  async function poll() {
    const v = view;
    if (!v || !v.host.isConnected || v.host.closest('[hidden]') || !state.pane) return;
    const pane = state.pane;
    try {
      const r = await fetch('/api/herdr/pane?pane=' + encodeURIComponent(pane), { cache: 'no-store', headers: { 'x-loops-token': v.ctx.token } });
      const j = await r.json().catch(() => ({}));
      if (view !== v || state.pane !== pane) return;
      v.error = j.ok ? '' : (j.error || tr(v.ctx.language, 'Лента агента недоступна.', 'Agent output is unavailable.'));
      const key = j.ok ? j.lines.join('\n') : null;
      if (j.ok && key !== v.lines) {
        const feed = v.host.querySelector('[data-herdr-feed]'), atEnd = feed.scrollHeight - feed.scrollTop - feed.clientHeight < 24;
        feed.innerHTML = transcriptHTML(j.lines); v.lines = key;
        if (atEnd) feed.scrollTop = feed.scrollHeight;
      }
    } catch { v.error = tr(v.ctx.language, 'Табло не отвечает.', 'The board is not responding.'); }
    v.host.querySelector('[data-herdr-note]').textContent = v.error || '';
  }

  // Called after every Chats render and every /api/status tick; a re-rendered workspace gets a fresh host.
  function sync(host, ctx) {
    if (!view || view.host !== host) { clearInterval(view?.timer); view = { host, ctx, lines: null, rows: [], error: '' }; mount(host, ctx.language); view.timer = setInterval(() => { if (!host.isConnected) { clearInterval(view?.host === host ? view.timer : 0); return; } void poll(); }, 2000); void poll(); }
    view.ctx = ctx;
    refresh();
  }

  globalThis.VabesHerdrAgents = Object.freeze({ sync, agentRows, composeBlock, listHTML, transcriptHTML });
})();
