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
.herdr-agents--empty{grid-template-columns:minmax(0,1fr)}
.herdr-agents--empty .herdr-agents-list{display:none}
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
.herdr-agents-note{margin:0;color:var(--mut)}
.chats-terminal[data-herdr-pane-view] .chats-terminal-cycle-bar,.chats-terminal[data-herdr-pane-view] .chats-terminal-body,.chats-terminal[data-herdr-pane-view] [data-terminal-create],.chats-terminal[data-herdr-pane-view] .chats-terminal-menu,.chats-terminal[data-herdr-pane-view] .chats-terminal-expand{display:none}
.herdr-pane-terminal{display:flex;flex-direction:column;gap:8px;flex:1;min-height:0;padding:0 8px 8px}
.herdr-pane-terminal-head{display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap}
.herdr-pane-terminal-title{margin:0;font:600 12px/1.4 var(--sans)}
.herdr-pane-terminal-feed{flex:1;min-height:120px;overflow:auto;margin:0;padding:10px;border:1px solid var(--line);border-radius:10px;background:#1e1e1e;color:#d4d4d4;font:12px/1.45 var(--mono);white-space:pre-wrap;word-break:break-word}
.herdr-pane-terminal-note{margin:0;color:var(--mut);font-size:11px}`;

  let view = null; // { host, pane, lines, timer, draft, ctx }
  const state = { pane: '', draft: new Map() };

  function mount(host, lang) {
    if (!document.getElementById('herdr-agents-css')) { const s = document.createElement('style'); s.id = 'herdr-agents-css'; s.textContent = CSS; document.head.append(s); }
    host.innerHTML = `<div class="herdr-agents"><ul class="herdr-agents-list" data-herdr-list aria-label="${esc(tr(lang, 'Агенты Herdr', 'Herdr agents'))}"></ul><section class="herdr-agents-thread"><div class="herdr-agents-head"><p class="herdr-agents-note" data-herdr-note role="status"></p><button type="button" class="btn" data-herdr-terminal>${esc(tr(lang, 'Открыть терминал', 'Open terminal'))}</button></div><div class="herdr-agents-feed" data-herdr-feed></div><form class="herdr-agents-compose" data-herdr-compose><textarea rows="2" maxlength="3000" aria-label="${esc(tr(lang, 'Сообщение агенту', 'Message to the agent'))}"></textarea><button type="submit" class="btn">${esc(tr(lang, 'Отправить', 'Send'))}</button><p class="herdr-agents-note" data-herdr-reason></p></form></section></div>`;
    host.addEventListener('click', (e) => {
      const row = e.target.closest('[data-herdr-agent]');
      if (row) { select(row.dataset.herdrAgent); refresh(); void poll(); return; }
      if (e.target.closest('[data-herdr-terminal]')) view.ctx.openTerminal?.(state.pane);
    });
    host.querySelector('textarea').addEventListener('input', (e) => state.draft.set(state.pane, e.target.value));
    host.querySelector('[data-herdr-compose]').addEventListener('submit', async (e) => {
      e.preventDefault();
      const area = e.target.querySelector('textarea'), button = e.target.querySelector('button'), text = area.value.trim();
      const pane = state.pane, row = view.rows.find((r) => r.pane === pane);
      if (!text || !row || view.sending || composeBlock(view.ctx.status, row, view.ctx.language)) return;
      view.sending = true; button.disabled = true;
      try {
        const r = await view.ctx.send(row.lane, text);
        // HERDR-2 answers refusals with HTTP 200 and a reason: only a real delivery may clear the text.
        if (sentOk(r)) { state.draft.delete(pane); if (state.pane === pane) area.value = ''; }
      } finally { view.sending = false; refresh(); }
    });
  }

  const sentOk = (reply) => /^(Доставлено|Отправлено)/.test(String(reply ?? ''));

  // A new pane or a cleared feed must be redrawn by the next poll even when the pane text is unchanged.
  function select(pane) { if (state.pane !== pane) { state.pane = pane; view.lines = null; view.host.querySelector('[data-herdr-feed]').innerHTML = ''; } }

  function emptyNote(h, rows, lang) {
    if (!h || h.state === 'off') return tr(lang, 'Herdr не подключён к табло.', 'Herdr is not connected to the board.');
    if (h.state === 'connecting') return tr(lang, 'Подключаюсь к Herdr…', 'Connecting to Herdr…');
    if (h.state === 'unavailable') return tr(lang, 'Нет связи с Herdr — агенты не видны.', 'No connection to Herdr — agents are not visible.');
    return rows.length ? '' : tr(lang, 'В Herdr сейчас нет агентов.', 'No agents in Herdr right now.');
  }

  function refresh() {
    const { host, ctx } = view, lang = ctx.language;
    view.rows = agentRows(ctx.status, ctx.heroFor, globalThis.VabesTeamArt?.characters || []);
    if (!view.rows.some((r) => r.pane === state.pane)) select(view.rows[0]?.pane || '');
    // The list is rebuilt only when agents change; selection flips aria-pressed in place, so keyboard focus stays.
    const list = host.querySelector('[data-herdr-list]'), html = listHTML(view.rows, '', lang);
    if (list.dataset.sig !== html) { list.innerHTML = html; list.dataset.sig = html; ctx.hydrate?.(); }
    for (const b of list.querySelectorAll('[data-herdr-agent]')) b.setAttribute('aria-pressed', String(b.dataset.herdrAgent === state.pane));
    host.querySelector('.herdr-agents').classList.toggle('herdr-agents--empty', !view.rows.length);
    host.querySelector('[data-herdr-note]').textContent = emptyNote(ctx.status?.herdr, view.rows, lang) || view.error || '';
    const row = view.rows.find((r) => r.pane === state.pane), reason = composeBlock(ctx.status, row, lang);
    host.querySelector('[data-herdr-compose]').hidden = !row; // no agent to answer -> no reply box, only the note above
    const area = host.querySelector('textarea');
    area.disabled = !!reason; host.querySelector('[data-herdr-compose] button').disabled = !!reason || view.sending;
    if (document.activeElement !== area) area.value = state.draft.get(state.pane) || '';
    host.querySelector('[data-herdr-reason]').textContent = reason;
  }

  // Polls only while the Agents tab is on screen: other sections are hidden by CSS, not by [hidden].
  const onScreen = (host) => host.isConnected && !host.closest('[hidden]') && host.offsetParent !== null && !document.hidden;

  async function poll() {
    const v = view;
    if (!v || !onScreen(v.host) || !state.pane) return;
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
    } catch { if (view === v) v.error = tr(v.ctx.language, 'Табло не отвечает.', 'The board is not responding.'); }
    if (view === v) v.host.querySelector('[data-herdr-note]').textContent = emptyNote(v.ctx.status?.herdr, v.rows, v.ctx.language) || v.error || '';
  }

  // Called after every Chats render and every /api/status tick; a re-rendered workspace gets a fresh host.
  function sync(host, ctx) {
    const fresh = !view || view.host !== host;
    if (fresh) {
      clearInterval(view?.timer);
      view = { host, ctx, lines: null, rows: [], error: '', sending: false };
      mount(host, ctx.language);
      view.timer = setInterval(() => { if (!host.isConnected) { clearInterval(view?.host === host ? view.timer : 0); return; } void poll(); }, 2000);
    }
    view.ctx = ctx;
    refresh();
    if (fresh) void poll();
  }

  let termView = null; // { host, pane, ctx, lines, timer, error }

  async function pollTerminal() {
    const v = termView;
    if (!v || !v.pane || !v.host.isConnected) return;
    const pane = v.pane;
    try {
      const r = await fetch('/api/herdr/pane?pane=' + encodeURIComponent(pane), { cache: 'no-store', headers: { 'x-loops-token': v.ctx.token } });
      const j = await r.json().catch(() => ({}));
      if (termView !== v || v.pane !== pane) return;
      v.error = j.ok ? '' : (j.error || tr(v.ctx.language, 'Панель Herdr недоступна.', 'Herdr pane is unavailable.'));
      const text = j.ok ? j.lines.join('\n') : '';
      if (j.ok && text !== v.lines) {
        const feed = v.host.querySelector('[data-herdr-pane-feed]');
        const atEnd = feed.scrollHeight - feed.scrollTop - feed.clientHeight < 24;
        feed.textContent = text; v.lines = text;
        if (atEnd) feed.scrollTop = feed.scrollHeight;
      }
    } catch { if (termView === v) v.error = tr(v.ctx.language, 'Табло не отвечает.', 'The board is not responding.'); }
    const note = v.host.querySelector('[data-herdr-pane-note]');
    if (note) note.textContent = v.error || '';
  }

  function mountTerminal(shell, ctx) {
    if (!document.getElementById('herdr-agents-css')) { const s = document.createElement('style'); s.id = 'herdr-agents-css'; s.textContent = CSS; document.head.append(s); }
    let panel = shell.querySelector('[data-herdr-pane-terminal]');
    if (!panel) {
      panel = document.createElement('section');
      panel.className = 'herdr-pane-terminal';
      panel.dataset.herdrPaneTerminal = '';
      panel.innerHTML = `<div class="herdr-pane-terminal-head"><p class="herdr-pane-terminal-title" data-herdr-pane-title></p><button type="button" class="btn" data-herdr-pane-close>${esc(tr(ctx.language, 'Терминал проекта', 'Project terminal'))}</button></div><p class="herdr-pane-terminal-note" data-herdr-pane-note role="status"></p><pre class="herdr-pane-terminal-feed" data-herdr-pane-feed></pre>`;
      shell.append(panel);
      panel.addEventListener('click', (e) => { if (e.target.closest('[data-herdr-pane-close]')) termView?.ctx?.onClose?.(); });
    }
    panel.querySelector('[data-herdr-pane-title]').textContent = tr(ctx.language, `Herdr · ${ctx.pane}`, `Herdr · ${ctx.pane}`);
    return panel;
  }

  function syncTerminal(shell, ctx) {
    if (!shell || !ctx?.pane) return;
    const fresh = !termView || termView.shell !== shell || termView.pane !== ctx.pane;
    if (fresh) {
      clearInterval(termView?.timer);
      const host = mountTerminal(shell, ctx);
      termView = { shell, host, pane: ctx.pane, ctx, lines: null, error: '', timer: null };
      termView.timer = setInterval(() => { if (!shell.isConnected) { clearInterval(termView?.timer || 0); return; } void pollTerminal(); }, 2000);
    }
    termView.ctx = ctx;
    termView.host.querySelector('[data-herdr-pane-title]').textContent = tr(ctx.language, `Herdr · ${ctx.pane}`, `Herdr · ${ctx.pane}`);
    void pollTerminal();
  }

  globalThis.VabesHerdrAgents = Object.freeze({ sync, syncTerminal, agentRows, composeBlock, listHTML, transcriptHTML, sentOk });
})();
