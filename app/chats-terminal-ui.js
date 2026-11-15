(() => {
  let current;
  const projectSelections = new Map();
  const laneSelections = new Map();
  const suspendedProjects = new Set();
  const writers = new Map();
  const INPUT_CHUNK = 16384;
  const POLL_BACKOFF_MS = [1000, 2000, 5000, 10000];
  const TERMINAL_THEME = {
    background: '#1d1e20', foreground: '#e2e2e2', cursor: '#e5e5e5', cursorAccent: '#1d1e20',
    selectionBackground: '#4a4a4a',
    black: '#000000', red: '#cd3131', green: '#0dbc79', yellow: '#e5e510',
    blue: '#2472c8', magenta: '#bc3fbc', cyan: '#11a8cd', white: '#e5e5e5',
    brightBlack: '#666666', brightRed: '#f14c4c', brightGreen: '#23d18b', brightYellow: '#f5f543',
    brightBlue: '#3b8eea', brightMagenta: '#d670d6', brightCyan: '#29b8db', brightWhite: '#e5e5e5',
  };
  const unconfirmed = error => error.message === 'request-timeout' || ['TypeError', 'SyntaxError'].includes(error.name);

  function flushInput(key, writer) {
    clearTimeout(writer.timer);
    writer.timer = 0;
    if (writer.running || !writer.pending.length) return;
    writer.running = true;
    void (async () => {
      try {
        while (writer.pending.length) {
          const data = writer.pending.slice(0, INPUT_CHUNK);
          writer.pending = writer.pending.slice(INPUT_CHUNK);
          await writer.send(data);
        }
      } catch (error) {
        // The server may have received the write. Never resend it or its queued continuation.
        writer.pending = '';
        if (current?.project === writer.project) current.reportWriteError(writer.id, error);
      } finally {
        writer.running = false;
        if (writer.pending.length) flushInput(key, writer);
        else writers.delete(key);
      }
    })();
  }

  function setProjectSuspended(project, suspended) {
    if (suspended) suspendedProjects.add(project);
    else suspendedProjects.delete(project);
    if (current?.project === project) current.syncVisibility();
  }

  function mount(host, { project, token, language, origin = location.origin, session, fetchImpl = fetch }) {
    if (current?.host === host) { current.syncVisibility(); return; }
    current?.dispose();
    if (session) projectSelections.set(project, session);
    const en = language === 'en';
    const say = (ru, english) => en ? english : ru;
    const tabs = host.querySelector('[data-terminal-tabs]');
    const surface = host.querySelector('[data-terminal-surface]');
    const status = host.querySelector('[data-terminal-status]');
    const create = host.querySelector('[data-terminal-create]');
    const close = host.querySelector('[data-terminal-close]');
    const laneSelect = host.querySelector('[data-terminal-lane]');
    const runOnce = host.querySelector('[data-terminal-run-once]');
    const runCycle = host.querySelector('[data-terminal-run-cycle]');
    const Terminal = globalThis.Terminal;
    const Fit = globalThis.FitAddon?.FitAddon;
    if (!Terminal || !Fit) {
      status.textContent = say('Не загружены компоненты терминала.', 'Terminal components could not load.');
      create.disabled = true;
      return;
    }

    const ALL_PROJECTS = 'all';
    const dismissedCycleRuns = new Map();
    let sessions = [], lanes = [], selected, terminal, fit, cursor = 0, closed = false;
    let outputRequest, outputComplete = false, sessionRevision = 0;
    let rosterLoaded = false, rosterDirty = false, wasVisible = false;
    let loading = false, timer = 0, fitTimer = 0, errorUntil = 0, pollFailures = 0;
    let endedLedger = [];
    let tabButtons = new Map();
    const visible = () => !suspendedProjects.has(project) && !document.hidden && host.isConnected && host.getClientRects().length > 0;
    const label = error => {
      if (error.message === 'session-limit' && Array.isArray(error.sessions) && error.sessions.length) {
        const names = error.sessions.map(row => row.name).filter(Boolean).join(', ');
        return say(
          `Достигнут лимит открытых сессий. Закройте вкладку: ${names}.`,
          `The open session limit was reached. Close a tab: ${names}.`,
        );
      }
      return ({
      'cycle-unknown': say('Цикл не принадлежит выбранному проекту.', 'The cycle does not belong to this project.'),
      'cycle-once-unsupported': say('Этот исполнитель пока поддерживает запуск полного цикла.', 'This runner currently supports full cycles.'),
      'cycle-active': say('Цикл уже запущен.', 'The cycle is already running.'),
      'cycle-starting': say('Запуск уже обрабатывается. Повторите через несколько секунд.', 'A launch is already pending. Try again in a few seconds.'),
      'cycle-start-cancelled': say('Запуск отменён более новой командой остановки или перезапуска.', 'A newer stop or restart command cancelled this launch.'),
      'cycle-hold': say('Цикл остановлен защитой или ждёт решения владельца.', 'The cycle is on hold or stopped by a guard.'),
      'cycle-limit': say('Лимит провайдера пока действует.', 'The provider limit is still active.'),
      'cycle-no-launcher': say('Лаунчер цикла недоступен.', 'The cycle launcher is unavailable.'),
      'cycle-launch-failed': say('Не удалось запустить цикл.', 'Could not start the cycle.'),
      'cycle-launch-unconfirmed': say('Сервер не подтвердил запуск. Проверьте список сессий перед повтором.', 'Launch was not confirmed. Check the session list before retrying.'),
      'session-limit': say('Достигнут лимит открытых сессий. Закройте одну из открытых вкладок.', 'The open session limit was reached. Close one of the open tabs.'),
      'shell-unavailable': say('Не удалось запустить локальную оболочку.', 'Could not start the local shell.'),
      'shell-exited': say('Сессия завершилась. Ввод не отправлен.', 'The session has exited. Input was not sent.'),
      'unknown-session': say('Сессия больше недоступна.', 'The session is no longer available.'),
      'write-unconfirmed': say('Сервер не подтвердил ввод. Проверьте командную строку.', 'Input was not confirmed. Check the command line.'),
      'workspace-unavailable': say('Папка проекта недоступна.', 'The project folder is unavailable.'),
      'cycle-not-active': say('Цикл сейчас не запущен.', 'The cycle is not running.'),
      'unknown-project': say('Проект не подключён к табло.', 'The project is not registered on the dashboard.'),
      'request-timeout': say('Терминал не ответил вовремя. Проверьте ввод и повторите команду.', 'The terminal timed out. Check the input and retry the command.'),
    })[error.message] || say('Нет связи с терминалом.', 'The terminal is unavailable.');
    };
    const show = value => { if (status.textContent !== value) status.textContent = value; };

    async function api({ session, from, wait, body, controller = new AbortController() } = {}) {
      const url = new URL('/api/chat-terminal', origin);
      url.searchParams.set('project', project);
      if (session) url.searchParams.set('session', session);
      if (from != null) url.searchParams.set('cursor', String(from));
      if (wait) url.searchParams.set('wait', '1');
      const headers = { 'x-loops-token': token };
      if (body) headers['content-type'] = 'application/json';
      const timeoutMs = wait ? 5000 : body?.action === 'run-cycle' ? 15000 : 10000;
      let timedOut = false;
      const timeout = setTimeout(() => { timedOut = true; controller.abort(); }, timeoutMs);
      try {
        const response = await fetchImpl(url, { method: body ? 'POST' : 'GET', headers,
          body: body ? JSON.stringify(body) : undefined, cache: 'no-store', signal: controller.signal });
        const data = await response.json();
        if (!response.ok) {
          const err = new Error(data.error);
          if (Array.isArray(data.sessions)) err.sessions = data.sessions;
          throw err;
        }
        return data;
      } catch (error) {
        if (timedOut) throw new Error('request-timeout');
        throw error;
      } finally { clearTimeout(timeout); }
    }

    function queueInput(id, data) {
      const key = project + ':' + id;
      let writer = writers.get(key);
      if (!writer) {
        writer = { project, id, pending: '', timer: 0, running: false,
          send: chunk => api({ session: id, body: { action: 'write', data: chunk } }) };
        writers.set(key, writer);
      }
      writer.pending += data;
      if (/[\r\n]/.test(data) || writer.pending.length >= INPUT_CHUNK) flushInput(key, writer);
      else if (!writer.timer && !writer.running) writer.timer = setTimeout(() => flushInput(key, writer), 8);
    }

    function reportWriteError(id, error) {
      if (closed || id !== selected || !visible()) return;
      errorUntil = Date.now() + 4000;
      const known = ['shell-exited', 'unknown-session'].includes(error.message);
      show(label(known ? error : new Error('write-unconfirmed')));
    }

    function drawCycleActions() {
      const hubScope = project === ALL_PROJECTS;
      const lane = lanes.find(row => String(row.id) === laneSelect.value);
      const blocked = lane?.blocked ? label(new Error(lane.blocked)) : '';
      laneSelect.disabled = loading || !lanes.length;
      runOnce.disabled = hubScope || loading || !lane?.once;
      runOnce.title = lane && !lane.once ? label(new Error('cycle-once-unsupported'))
        : lane?.active ? label(new Error('cycle-active')) : blocked;
      runCycle.disabled = hubScope || loading || !lane;
      runCycle.title = lane?.active ? say('Открыть вывод запущенного цикла.', 'Open the running cycle output.') : blocked;
    }

    function laneDismissKey(row, laneId) {
      return (row.project || project) + ':' + laneId;
    }

    function drawLanes() {
      const previous = laneSelections.get(project);
      const options = lanes.map(lane => {
        const hint = lane.active ? say('работает', 'running')
          : lane.blocked === 'cycle-hold' ? say('на удержании', 'on hold')
          : lane.blocked === 'cycle-starting' ? say('запускается', 'starting') : '';
        const prefix = lane.projectName && project === ALL_PROJECTS ? lane.projectName + ' · ' : '';
        return new Option(hint ? prefix + lane.name + ' · ' + hint : prefix + lane.name, String(lane.id));
      });
      laneSelect.replaceChildren(...(options.length ? options : [new Option(say('Нет циклов проекта', 'No project cycles'), '')]));
      const preferred = lanes.find(lane => String(lane.id) === previous)
        || lanes.find(lane => lane.once && !lane.active && !lane.blocked)
        || lanes.find(lane => !lane.active && !lane.blocked);
      if (preferred) laneSelect.value = String(preferred.id);
      drawCycleActions();
    }

    function updateTabState(button, session) {
      if (!button) return;
      const state = session.running ? 'running' : session.exitCode ? 'error' : 'finished';
      if (button.dataset.state !== state) button.dataset.state = state;
    }

    function drawTabs() {
      const next = new Map();
      const ordered = project === ALL_PROJECTS
        ? [...sessions].sort((a, b) => String(a.project || '').localeCompare(String(b.project || ''))
          || String(a.name).localeCompare(String(b.name)))
        : sessions;
      for (const session of ordered) {
        let button = tabButtons.get(session.id);
        if (!button) {
          button = document.createElement('button');
          button.type = 'button';
          button.className = 'chats-terminal-tab';
          button.dataset.kind = session.kind === 'cycle' ? 'cycle' : 'shell';
          button.addEventListener('click', () => select(session.id, true));
        }
        const tabLabel = project === ALL_PROJECTS && session.kind === 'cycle' && session.project
          ? (lanes.find(row => row.project === session.project && row.id === session.lane)?.projectName || session.project)
            + ' · ' + session.name
          : session.name;
        if (button.textContent !== tabLabel) {
          button.textContent = tabLabel;
          button.title = tabLabel;
        }
        const pressed = String(session.id === selected);
        if (button.getAttribute('aria-pressed') !== pressed) button.setAttribute('aria-pressed', pressed);
        updateTabState(button, session);
        next.set(session.id, button);
      }
      const buttons = [...next.values()];
      if (buttons.length !== tabs.children.length || buttons.some((button, index) => tabs.children[index] !== button)) {
        tabs.replaceChildren(...buttons);
      }
      tabButtons = next;
      close.disabled = !selected || loading;
      create.disabled = loading;
      drawCycleActions();
    }

    function refit() {
      clearTimeout(fitTimer);
      fitTimer = setTimeout(() => {
        if (visible() && terminal && surface.clientWidth > 4 && surface.clientHeight > 4) fit.fit();
      }, 70);
    }

    function stopPolling() {
      clearTimeout(timer);
      timer = 0;
      outputRequest?.abort();
      outputRequest = null;
    }

    function syncVisibility() {
      if (closed) return;
      if (!host.isConnected) { if (current?.host === host) current.dispose(); return; }
      if (!visible()) {
        wasVisible = false;
        clearTimeout(fitTimer);
        stopPolling();
        return;
      }
      const reopening = !wasVisible && rosterLoaded;
      wasVisible = true;
      refit();
      if (!rosterLoaded && !loading) void action(refresh);
      else if (reopening || rosterDirty) refreshRoster();
      if (!timer) void poll();
    }

    function showSessionStatus() {
      if (loading || Date.now() < errorUntil) return;
      const row = sessions.find(item => item.id === selected);
      if (!row) {
        if (endedLedger.length) {
          show(say('Сессия завершена перезапуском табло — «+» откроет новую в той же папке.', 'Session ended by board restart — use + to open again in the same folder.'));
          return;
        }
        show(say('Откройте PowerShell или выберите цикл проекта.', 'Open PowerShell or select a project cycle.'));
      } else if (row.kind === 'cycle') {
        show(row.running ? say('Живой вывод цикла', 'Live cycle output')
          : row.exitCode ? say('Запуск завершился с ошибкой. Код ', 'Run ended with an error. Code ') + row.exitCode
          : say('Вывод завершён.', 'Output ended.'));
      } else {
        show(row.running ? '' : say('Сессия завершилась. Код ', 'Session exited. Code ') + (row.exitCode ?? '—'));
      }
    }

    function select(id, focus = false) {
      if (id === selected && terminal) { if (focus && visible()) terminal.focus(); return; }
      stopPolling();
      terminal?.dispose();
      surface.replaceChildren();
      selected = id;
      if (id) host.dataset.terminalSession = id;
      else delete host.dataset.terminalSession;
      cursor = 0;
      outputComplete = false;
      drawTabs();
      if (!id) {
        projectSelections.delete(project);
        terminal = null;
        showSessionStatus();
        return;
      }
      projectSelections.set(project, id);
      if (focus) errorUntil = 0;
      const watching = sessions.find(row => row.id === id)?.kind === 'cycle';
      terminal = new Terminal({
        fontFamily: "Consolas, 'Cascadia Mono', 'Courier New', monospace",
        fontSize: 13,
        scrollback: 2000,
        cursorBlink: false,
        cursorStyle: 'block',
        cursorInactiveStyle: 'outline',
        disableStdin: watching,
        allowProposedApi: false,
        theme: TERMINAL_THEME,
      });
      fit = new Fit();
      terminal.loadAddon(fit);
      terminal.open(surface);
      terminal.onData(data => {
        if (closed || suspendedProjects.has(project) || id !== selected || watching || !sessions.find(row => row.id === id)?.running) return;
        queueInput(id, data);
      });
      terminal.onResize(({ cols, rows }) => {
        if (!closed && !suspendedProjects.has(project) && id === selected && !watching && sessions.find(row => row.id === id)?.running) {
          void api({ session: id, body: { action: 'resize', cols: Math.min(400, cols), rows: Math.min(150, rows) } }).catch(() => {});
        }
      });
      refit();
      if (focus && visible()) terminal.focus();
      showSessionStatus();
      void poll();
    }

    async function autoAttachActiveCycles() {
      for (const lane of lanes.filter(row => row.active)) {
        const cycleProject = lane.project || project;
        const dismissKey = laneDismissKey({ project: cycleProject }, lane.id);
        if (dismissedCycleRuns.get(dismissKey) === lane.runKey) continue;
        const hasTab = sessions.some(row => row.kind === 'cycle' && row.lane === lane.id
          && (row.project || project) === cycleProject);
        if (hasTab) continue;
        try {
          const body = { action: 'run-cycle', lane: lane.id, mode: 'attach',
            ...(cycleProject !== project ? { project: cycleProject } : {}) };
          const result = await api({ body });
          if (closed) return;
          if (!sessions.some(row => row.id === result.session.id)) sessions.push(result.session);
        } catch {}
      }
    }

    async function refresh() {
      const revision = ++sessionRevision;
      const selectionBefore = selected;
      const data = await api();
      if (closed || revision !== sessionRevision) return;
      rosterLoaded = true;
      const rosterBeforeAttach = data.sessions;
      sessions = rosterBeforeAttach;
      lanes = data.lanes || [];
      endedLedger = Array.isArray(data.endedLedger) ? data.endedLedger : [];
      drawLanes();
      await autoAttachActiveCycles();
      const preferred = selectionBefore ?? projectSelections.get(project);
      if (preferred && sessions.some(row => row.id === preferred)) select(preferred, false);
      else if (!selectionBefore) select((rosterBeforeAttach.at(-1) || sessions.at(-1))?.id);
      else select(sessions.some(row => row.id === preferred) ? preferred : sessions.at(-1)?.id);
      drawTabs();
    }

    function refreshRoster() {
      rosterDirty = true;
      if (closed || loading || !visible()) return;
      rosterDirty = false;
      void refresh().catch(() => {});
    }

    async function poll() {
      if (closed || !visible() || !selected || outputComplete || outputRequest) return;
      const request = new AbortController();
      outputRequest = request;
      const id = selected;
      const shell = sessions.find(row => row.id === id)?.kind !== 'cycle';
      let nextPoll = 260;
      try {
        const data = await api({ session: id, from: cursor, wait: shell, controller: request });
        if (outputRequest !== request || !visible()) return;
        if (data.reset) terminal.reset();
        if (data.output) terminal.write(data.output);
        cursor = data.cursor;
        const row = sessions.find(item => item.id === id);
        if (row) {
          row.running = data.running;
          row.exitCode = data.exitCode;
          updateTabState(tabButtons.get(id), row);
        }
        outputComplete = data.running === false;
        pollFailures = 0;
        if (shell && data.waitSupported === true) nextPoll = 0;
        showSessionStatus();
      } catch (error) {
        if (outputRequest !== request || !visible()) return;
        pollFailures = Math.min(pollFailures + 1, POLL_BACKOFF_MS.length);
        nextPoll = POLL_BACKOFF_MS[pollFailures - 1] || 10000;
        if (!loading && Date.now() >= errorUntil) show(say('Табло временно недоступно. Повтор через несколько секунд.', 'Board unreachable. Retrying shortly.'));
        if (error.message === 'unknown-session') await refresh().catch(() => {});
      } finally {
        if (outputRequest === request) {
          outputRequest = null;
          if (!closed && visible() && selected && !outputComplete) {
            timer = setTimeout(() => { timer = 0; void poll(); }, nextPoll);
          }
        }
      }
    }

    async function action(run, progress, mutation = false) {
      if (loading || closed) return;
      loading = true;
      errorUntil = 0;
      if (progress) show(progress);
      drawTabs();
      try { await run(); }
      catch (error) {
        if (!closed) {
          if (mutation && unconfirmed(error)) refreshRoster();
          errorUntil = Date.now() + 4000;
          show(label(error));
        }
      }
      finally {
        loading = false;
        if (closed) {
          if (mutation && current?.project === project) current.refreshRoster();
        } else {
          drawTabs();
          showSessionStatus();
          if (rosterDirty) refreshRoster();
        }
      }
    }

    create.addEventListener('click', () => void action(async () => {
      const result = await api({ body: { action: 'create', cols: terminal?.cols || 80, rows: terminal?.rows || 24 } });
      if (closed) return;
      sessionRevision++;
      sessions.push(result.session);
      select(result.session.id, true);
    }, undefined, true));
    function run(mode) {
      const lane = lanes.find(row => String(row.id) === laneSelect.value);
      if (!lane || (mode === 'once' && !lane.once)) return;
      laneSelections.set(project, String(lane.id));
      void action(async () => {
        let result;
        try {
          result = await api({ body: { action: 'run-cycle', lane: Number(lane.id), mode } });
        } catch (error) {
          if (!unconfirmed(error)) throw error;
          if (!closed) refreshRoster();
          throw new Error('cycle-launch-unconfirmed');
        }
        if (closed) return;
        sessionRevision++;
        if (!sessions.some(row => row.id === result.session.id)) sessions.push(result.session);
        select(result.session.id, true);
      }, mode === 'once' ? say('Запускаю одну итерацию…', 'Starting one iteration…') : say('Запускаю цикл…', 'Starting cycle…'), true);
    }
    laneSelect.addEventListener('change', () => {
      laneSelections.set(project, laneSelect.value);
      drawCycleActions();
    });
    runOnce.addEventListener('click', () => run('once'));
    runCycle.addEventListener('click', () => run('cycle'));
    close.addEventListener('click', () => void action(async () => {
      const id = selected;
      if (!id) return;
      const row = sessions.find(item => item.id === id);
      await api({ session: id, body: { action: 'close' } });
      if (!closed) {
        if (row?.kind === 'cycle' && row.lane != null) {
          const lane = lanes.find(item => item.id === row.lane && (!item.project || item.project === (row.project || project)));
          const key = laneDismissKey(row, row.lane);
          dismissedCycleRuns.set(key, lane?.runKey ?? dismissedCycleRuns.get(key) ?? 'closed');
        }
        await refresh();
      }
    }, undefined, true));

    const resize = new ResizeObserver(syncVisibility);
    resize.observe(surface);
    document.addEventListener('visibilitychange', syncVisibility);
    current = { host, project, syncVisibility, refreshRoster, reportWriteError, dispose() {
      closed = true;
      stopPolling();
      clearTimeout(fitTimer);
      resize.disconnect();
      document.removeEventListener('visibilitychange', syncVisibility);
      terminal?.dispose();
      if (current?.host === host) current = null;
    } };
    syncVisibility();
  }

  globalThis.VabesChatsTerminal = { mount, setProjectSuspended };
  document.addEventListener('DOMContentLoaded', () => globalThis.syncChatsTerminal?.(), { once: true });
})();
