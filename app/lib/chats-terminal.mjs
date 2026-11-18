import fs from 'node:fs';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { createRequire } from 'node:module';
import { spawnSync } from 'node:child_process';
import { resolveChatDispatchDir } from './chat-sessions.mjs';
import { ALL_PROJECTS_SCOPE, normalizeWorkspaceSettings, validateProjectsRoot } from './projects-root.mjs';
import { safeChildEnv } from './safe-child-env.mjs';
import { appendTerminalLedger, readRecentTerminalLedger } from './terminal-session-ledger.mjs';

const require = createRequire(import.meta.url);
const OUTPUT_LIMIT = 256 * 1024;
const INPUT_LIMIT = 64 * 1024;
const SESSIONS_PER_KIND = 12;
const CYCLE_SESSIONS_PER_PROJECT = 12;
const CYCLE_SESSIONS_TOTAL = 40;
const CYCLE_SAMPLE_INTERVAL_MS = 500;

function send(res, status, data) {
  if (res.destroyed) return;
  res.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' });
  res.end(JSON.stringify(data));
}

async function readInput(req) {
  let size = 0;
  const chunks = [];
  for await (const chunk of req) {
    size += chunk.length;
    if (size <= INPUT_LIMIT * 2) chunks.push(chunk);
  }
  if (size > INPUT_LIMIT * 2) return null;
  try { return JSON.parse(Buffer.concat(chunks).toString('utf8')); } catch { return null; }
}

function terminalEnvironment() {
  return safeChildEnv();
}

function defaultSpawn(cwd, cols, rows) {
  const { spawn } = require('node-pty');
  const windows = process.platform === 'win32';
  const shell = windows ? path.join(process.env.SystemRoot || 'C:\\Windows', 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe') : '/bin/sh';
  return spawn(shell, windows ? ['-NoLogo', '-NoProfile'] : ['-i'], {
    name: 'xterm-256color', cols, rows, cwd, env: terminalEnvironment(),
  });
}

function stopTerminal(pty) {
  if (process.platform !== 'win32') { pty.kill(); return; }
  // ConPTY's console-list helper can fail to attach when the monitor runs hidden.
  // Only stop the process tree identified by the PTY that this monitor started.
  const pid = pty.pid;
  if (!Number.isSafeInteger(pid) || pid <= 0) throw new Error('missing-shell-pid');
  const taskkill = path.join(process.env.SystemRoot || 'C:\\Windows', 'System32', 'taskkill.exe');
  try { pty.kill(); } catch {} 
  const result = spawnSync(taskkill, ['/PID', String(pid), '/T', '/F'], {
    stdio: 'ignore', windowsHide: true, timeout: 5000,
  });
  if (result.status === 0) return;
  try { process.kill(pid, 0); }
  catch (error) { if (error.code === 'ESRCH') return; }
  throw new Error('terminal-close-failed');
}

function dimensions(input) {
  const { cols, rows } = input;
  return Number.isInteger(cols) && cols >= 2 && cols <= 400 && Number.isInteger(rows) && rows >= 2 && rows <= 150
    ? { cols, rows } : null;
}

function sessionView(session) {
  const { id, name, running, exitCode } = session;
  return {
    id, name, running, exitCode,
    folder: session.cwd || '',
    startedAt: session.startedAt || null,
    lastActivityAt: session.lastActivityAt || null,
    ...(session.cycle ? { kind: 'cycle', lane: session.lane, project: session.project } : {}),
  };
}

/** Terminal processes belong to the local monitor and survive switching chats and tabs. */
/** `workspace` (W196): `project=all` opens a shell in the owner's projects folder from Settings. */
export function createChatTerminal({
  token, projects, spawn = defaultSpawn, cycles, workspace,
  now = () => performance.now(), appRoot = '',
  onSessionClose,
}) {
  const sessions = new Map();
  const startingCycles = new Set();
  const reservedCycleTabs = new Set();
  let cycleSlotsReserved = 0;
  let sequence = 0;

  function wake(session) {
    for (const waiter of session.waiters || []) waiter();
    session.waiters?.clear();
  }

  function append(session, data) {
    session.output += data;
    let extra = session.output.length - OUTPUT_LIMIT;
    if (extra > 0) {
      const first = session.output.charCodeAt(extra);
      if (first >= 0xdc00 && first <= 0xdfff) extra++;
      session.base += extra;
      session.output = session.output.slice(extra);
    }
    session.lastActivityAt = new Date().toISOString();
    if (data) wake(session);
  }

  async function updateCycle(session, { stateOnly = false } = {}) {
    if (!session.cycle || !session.running) return;
    if (session.sample) return session.sample;
    if (!stateOnly && now() - session.sampledAt < CYCLE_SAMPLE_INTERVAL_MS) return;
    session.sample = (async () => {
      const running = await session.cycle.running();
      if (stateOnly && running) return;
      const output = await session.cycle.read({ flush: !running });
      const exitCode = running ? null : await session.cycle.exitCode();
      if (sessions.get(session.id) !== session) return;
      session.running = running;
      session.exitCode = exitCode;
      session.sampledAt = now();
      append(session, output);
    })();
    try { await session.sample; } finally { session.sample = null; }
  }

  function writeShutdownNotice(session) {
    if (!session.pty || !session.running || session.cycle) return;
    try {
      session.pty.write('\r\n\x1b[33m[tablo]\x1b[0m \u0421\u0435\u0441\u0441\u0438\u044f \u0437\u0430\u0432\u0435\u0440\u0448\u0435\u043d\u0430 \u043f\u0435\u0440\u0435\u0437\u0430\u043f\u0443\u0441\u043a\u043e\u043c \u0442\u0430\u0431\u043b\u043e.\r\n');
    } catch {}
  }

  function close(session, reason = 'user-close') {
    if (appRoot && session.id) {
      appendTerminalLedger(appRoot, {
        type: 'close',
        id: session.id,
        name: session.name,
        project: session.project,
        folder: session.cwd || '',
        reason,
      });
    }
    if (session.running && session.pty) stopTerminal(session.pty);
    sessions.delete(session.id);
    wake(session);
    for (const listener of session.listeners) listener.dispose();
    if (typeof onSessionClose === 'function') onSessionClose(session);
  }

  function finishedTab(tabs, project) {
    const finished = tabs.filter(row => !row.running && !reservedCycleTabs.has(row));
    return finished.find(row => row.project === project) || finished[0];
  }

  function closeShellSession(sessionId) {
    const session = sessions.get(sessionId);
    if (!session) return false;
    close(session);
    return true;
  }

  function startShellSession(project, cwd, input = {}) {
    const shells = [...sessions.values()].filter(row => row.pty);
    const replace = shells.length >= SESSIONS_PER_KIND ? finishedTab(shells, project) : null;
    if (shells.length >= SESSIONS_PER_KIND && !replace) {
      return { ok: false, status: 409, error: 'session-limit' };
    }
    const { cols, rows } = dimensions(input) || { cols: 80, rows: 24 };
    let pty;
    try { pty = spawn(cwd, cols, rows); }
    catch { return { ok: false, status: 503, error: 'shell-unavailable' }; }
    if (replace) close(replace);
    const startedAt = new Date().toISOString();
    const customName = typeof input.name === 'string' ? String(input.name).trim().slice(0, 120) : '';
    const next = {
      id: randomUUID(), project,
      name: customName || (process.platform === 'win32' ? 'PowerShell ' : 'Shell ') + ++sequence,
      pty, running: true, exitCode: null, output: '', base: 0, listeners: [], waiters: new Set(),
      cwd, startedAt, lastActivityAt: startedAt,
      externalOpenKey: typeof input.externalOpenKey === 'string' ? input.externalOpenKey : null,
    };
    sessions.set(next.id, next);
    if (appRoot) {
      appendTerminalLedger(appRoot, {
        type: 'open', id: next.id, name: next.name, project, folder: cwd, scope: project,
      });
    }
    next.listeners = [
      pty.onData(data => append(next, data)),
      pty.onExit(({ exitCode }) => {
        next.running = false;
        next.exitCode = exitCode;
        wake(next);
        if (next.externalOpenKey && typeof onSessionClose === 'function') onSessionClose(next, 'shell-exit');
      }),
    ];
    const bootstrap = typeof input.bootstrap === 'string' ? input.bootstrap : '';
    if (bootstrap.length > 0 && bootstrap.length <= INPUT_LIMIT) {
      try {
        pty.write(bootstrap);
        if (!/[\r\n]$/.test(bootstrap)) pty.write('\r\n');
      } catch {}
    }
    return { ok: true, session: next };
  }

  function cycleSlot(project) {
    const tabs = [...sessions.values()].filter(row => row.cycle);
    const inProject = tabs.filter(row => row.project === project);
    const replacements = tabs.filter(row => reservedCycleTabs.has(row)).length;
    const total = tabs.length + cycleSlotsReserved - replacements;
    if (total >= CYCLE_SESSIONS_TOTAL) {
      const replace = finishedTab(tabs, project);
      return replace ? { replace } : null;
    }
    if (inProject.length >= CYCLE_SESSIONS_PER_PROJECT) {
      const replace = finishedTab(inProject, project) || finishedTab(tabs, project);
      return replace ? { replace } : null;
    }
    return { replace: null };
  }

  async function openCycle(project, lane, mode) {
    const key = project + ':' + lane;
    const attach = mode === 'attach';
    if (!attach && startingCycles.has(key)) return { status: 409, error: 'cycle-starting' };
    if (!attach) startingCycles.add(key);
    try {
      const existing = [...sessions.values()].find(row => row.project === project && row.lane === lane && row.running);
      if (existing) {
        await updateCycle(existing, { stateOnly: true });
        if (existing.running && sessions.has(existing.id)) {
          if (mode === 'once') return { status: 409, error: 'cycle-active' };
          return { status: 200, session: existing };
        }
      }
      let slot = cycleSlot(project);
      if (!slot) {
        // An offscreen view may have finished since it last polled.
        await Promise.allSettled([...sessions.values()].filter(row => row.cycle && row.running)
          .map(row => updateCycle(row, { stateOnly: true })));
        slot = cycleSlot(project);
      }
      if (!slot) return { status: 409, error: 'session-limit' };
      cycleSlotsReserved++;
      if (slot.replace) reservedCycleTabs.add(slot.replace);
      try {
        const result = await cycles.open(project, lane, mode);
        if (!result.ok) return { status: result.status || 409, error: result.error };
        if (slot.replace && sessions.has(slot.replace.id)) close(slot.replace);
        const next = { id: randomUUID(), project, lane, name: result.name, cycle: result,
          running: true, exitCode: null, output: '', base: 0, listeners: [], sampledAt: -Infinity };
        sessions.set(next.id, next);
        append(next, result.message || '');
        return { status: 201, session: next };
      } finally {
        cycleSlotsReserved--;
        if (slot.replace) reservedCycleTabs.delete(slot.replace);
      }
    } finally {
      if (!attach) startingCycles.delete(key);
    }
  }

  async function waitForOutput(session, res) {
    if (res.destroyed) return;
    await new Promise(resolve => {
      let timer;
      const done = () => {
        clearTimeout(timer);
        session.waiters.delete(done);
        res.off?.('close', done);
        resolve();
      };
      session.waiters.add(done);
      res.once?.('close', done);
      timer = setTimeout(done, 1000);
    });
  }

  async function handle(req, res) {
    const origin = req.headers.origin;
    const host = req.headers.host || '';
    if (!token || req.headers['x-loops-token'] !== token ||
        !/^(127\.0\.0\.1|localhost):\d+$/.test(host) ||
        (origin && origin !== 'http://' + host)) {
      send(res, 403, { ok: false, error: 'forbidden' });
      return;
    }

    const url = new URL(req.url, 'http://127.0.0.1');
    let resolved;
    if (url.searchParams.get('project') === ALL_PROJECTS_SCOPE) {
      const ws = normalizeWorkspaceSettings(typeof workspace === 'function' ? workspace() : null);
      const checked = ws.projectsRoot ? validateProjectsRoot(ws.projectsRoot) : { ok: false, error: 'unset' };
      resolved = checked.ok
        ? { ok: true, key: ALL_PROJECTS_SCOPE, dispatchDir: path.join(checked.path, '.dispatch') }
        : { ok: false, httpStatus: 404, error: ws.projectsRoot ? 'projects-root-unavailable' : 'projects-root-unset' };
    } else {
      resolved = resolveChatDispatchDir(url.searchParams.get('project'), projects());
    }
    if (!resolved.ok) {
      send(res, resolved.httpStatus, { ok: false, error: resolved.error });
      return;
    }
    const project = resolved.key;
    const id = url.searchParams.get('session');
    const session = id ? sessions.get(id) : null;
    if (id && (!session || session.project !== project)) {
      send(res, 404, { ok: false, error: 'unknown-session' });
      return;
    }

    if (req.method === 'GET') {
      if (!session) {
        const active = (project === ALL_PROJECTS_SCOPE ? [...sessions.values()]
          : [...sessions.values()].filter(row => row.project === project));
        let lanes = [];
        if (cycles) {
          if (project === ALL_PROJECTS_SCOPE) {
            const roster = typeof projects === 'function' ? projects() : {};
            for (const [key, row] of Object.entries(roster)) {
              for (const lane of await cycles.list(key)) {
                lanes.push({ ...lane, project: key, projectName: row.name || key });
              }
            }
          } else lanes = await cycles.list(project);
        }
        const endedLedger = appRoot
          ? readRecentTerminalLedger(appRoot, { limit: 40 }).filter((row) => row.type === 'close' && row.reason === 'board-restart')
          : [];
        send(res, 200, { ok: true, sessions: active.map(sessionView), lanes, endedLedger });
        return;
      }
      await updateCycle(session);
      const requested = Number(url.searchParams.get('cursor'));
      const wait = url.searchParams.get('wait') === '1' && !session.cycle;
      if (wait && session.running && Number.isSafeInteger(requested) &&
          requested === session.base + session.output.length) await waitForOutput(session, res);
      if (sessions.get(session.id) !== session) {
        send(res, 404, { ok: false, error: 'unknown-session' }); return;
      }
      const offset = Math.max(0, requested - session.base);
      const reset = !Number.isSafeInteger(requested) || requested < session.base || offset > session.output.length;
      send(res, 200, { ok: true, ...sessionView(session), output: session.output.slice(reset ? 0 : offset),
        cursor: session.base + session.output.length, reset, ...(wait ? { waitSupported: true } : {}) });
      return;
    }

    if (req.method !== 'POST') { send(res, 405, { ok: false, error: 'method-not-allowed' }); return; }
    const input = await readInput(req);
    if (!input) { send(res, 400, { ok: false, error: 'bad-input' }); return; }
    if (session && sessions.get(session.id) !== session) {
      send(res, 404, { ok: false, error: 'unknown-session' });
      return;
    }

    if (input.action === 'run-cycle' && !id) {
      if (!cycles || !Number.isSafeInteger(input.lane) || !['cycle', 'once', 'attach'].includes(input.mode)) {
        send(res, 400, { ok: false, error: 'bad-input' }); return;
      }
      let cycleProject = project;
      if (project === ALL_PROJECTS_SCOPE) {
        cycleProject = typeof input.project === 'string' ? input.project : '';
        const roster = typeof projects === 'function' ? projects() : {};
        if (input.mode !== 'attach' || !cycleProject || !roster[cycleProject]) {
          send(res, 400, { ok: false, error: 'bad-input' }); return;
        }
      }
      const result = await openCycle(cycleProject, input.lane, input.mode);
      send(res, result.status, result.session
        ? { ok: true, session: sessionView(result.session) } : { ok: false, error: result.error });
      return;
    }

    if (input.action === 'create' && !session) {
      const shells = [...sessions.values()].filter(row => row.pty);
      const replace = shells.length >= SESSIONS_PER_KIND ? finishedTab(shells, project) : null;
      if (shells.length >= SESSIONS_PER_KIND && !replace) {
        send(res, 409, {
          ok: false,
          error: 'session-limit',
          limit: SESSIONS_PER_KIND,
          sessions: shells.map(sessionView),
        }); return;
      }
      const cwd = path.dirname(resolved.dispatchDir);
      if (!path.isAbsolute(cwd) || !fs.statSync(cwd, { throwIfNoEntry: false })?.isDirectory()) {
        send(res, 404, { ok: false, error: 'workspace-unavailable' }); return;
      }
      const created = startShellSession(project, cwd, input);
      if (!created.ok) { send(res, created.status, { ok: false, error: created.error }); return; }
      send(res, 201, { ok: true, session: sessionView(created.session) });
      return;
    }

    if (!session) { send(res, 400, { ok: false, error: 'missing-session' }); return; }
    if (input.action === 'close') {
      closeShellSession(session.id);
    } else if (session.cycle) {
      send(res, 409, { ok: false, error: 'cycle-read-only' }); return;
    } else if (input.action === 'write' && typeof input.data === 'string' && input.data.length <= INPUT_LIMIT) {
      if (!session.running) { send(res, 409, { ok: false, error: 'shell-exited' }); return; }
      session.pty.write(input.data);
    } else if (input.action === 'resize' && dimensions(input)) {
      if (session.running) session.pty.resize(input.cols, input.rows);
    } else {
      send(res, 400, { ok: false, error: 'bad-input' }); return;
    }
    send(res, 200, { ok: true });
  }

  return {
    handle,
    createShellSession(project, input = {}) {
      const resolved = resolveChatDispatchDir(project, typeof projects === 'function' ? projects() : {});
      if (!resolved.ok) return { ok: false, status: resolved.httpStatus || 404, error: resolved.error || 'unknown-project' };
      let cwd = path.dirname(resolved.dispatchDir);
      const override = typeof input.cwd === 'string' ? path.resolve(input.cwd) : '';
      if (override && path.isAbsolute(override) && fs.statSync(override, { throwIfNoEntry: false })?.isDirectory()) {
        cwd = override;
      }
      if (!path.isAbsolute(cwd) || !fs.statSync(cwd, { throwIfNoEntry: false })?.isDirectory()) {
        return { ok: false, status: 404, error: 'workspace-unavailable' };
      }
      const created = startShellSession(project, cwd, input);
      return created.ok
        ? { ok: true, session: sessionView(created.session) }
        : { ok: false, status: created.status, error: created.error };
    },
    closeShellSession,
    dispose() {
      for (const session of [...sessions.values()]) {
        try {
          writeShutdownNotice(session);
          close(session, 'board-restart');
        } catch {}
      }
    },
  };
}

const CLIENT_ASSETS = new Map([
  ['/chat-terminal/xterm.js', ['@xterm/xterm', 'lib/xterm.js', 'text/javascript']],
  ['/chat-terminal/xterm.css', ['@xterm/xterm', 'css/xterm.css', 'text/css']],
  ['/chat-terminal/fit.js', ['@xterm/addon-fit', 'lib/addon-fit.js', 'text/javascript']],
]);

export function chatTerminalAsset(pathname) {
  const asset = CLIENT_ASSETS.get(pathname);
  if (!asset) return null;
  const [pkg, rel, type] = asset;
  try {
    const root = path.dirname(path.dirname(require.resolve(pkg)));
    return { type, data: fs.readFileSync(path.join(root, rel)) };
  } catch { return null; }
}
