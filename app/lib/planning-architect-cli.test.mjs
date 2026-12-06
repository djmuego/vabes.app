import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  probePlanningArchitectCli,
  resolveCursorNative,
  runPlanningArchitectCli,
  runPlanningArchitectCliAsync,
  setPlanningArchitectCliExecFileForTests,
  setPlanningArchitectCliSpawnForTests,
} from './planning-architect-cli.mjs';
import { setArchitectChannelJournalPathForTests } from './architect-channel-journal.mjs';

after(() => {
  setPlanningArchitectCliSpawnForTests(null);
  setArchitectChannelJournalPathForTests(null);
});

test('Cursor launcher resolves its native entry without a shell', () => {
  const launcher = path.join('C:', 'cursor-agent', 'agent.cmd');
  const version = path.join(path.dirname(launcher), 'versions', '2026.11.05-stable');
  const present = new Set([path.join(version, 'node.exe'), path.join(version, 'index.js')]);
  const io = {
    existsSync: file => present.has(file),
    readdirSync: () => [{ name: '2026.11.05-stable', isDirectory: () => true }],
  };
  assert.deepEqual(resolveCursorNative(launcher, io), {
    command: path.join(version, 'node.exe'), entry: path.join(version, 'index.js'),
  });
  assert.equal(resolveCursorNative(path.join('C:', 'cursor-agent', 'unknown.cmd'), {
    existsSync: () => false, readdirSync: () => [],
  }), null);
});

test('probe: Windows LOCALAPPDATA agent.cmd without PATH', (t) => {
  if (process.platform !== 'win32') {
    t.skip();
    return;
  }
  const cmd = path.join(process.env.LOCALAPPDATA || '', 'cursor-agent', 'agent.cmd');
  if (!fs.existsSync(cmd)) {
    t.skip();
    return;
  }
  const saved = process.env.PATH;
  process.env.PATH = process.env.SystemRoot ? path.join(process.env.SystemRoot, 'System32') : '';
  setPlanningArchitectCliSpawnForTests(null);
  try {
    const p = probePlanningArchitectCli('cursor', 'ru');
    assert.equal(p.ok, true, p.message);
    assert.match(String(p.executable), /agent\.cmd$/i);
  } finally {
    process.env.PATH = saved;
  }
});

test('probe: missing CLI → not configured', () => {
  setPlanningArchitectCliSpawnForTests((cmd, args, opts) => {
    if (cmd === 'where.exe') return { status: 1, stdout: '', stderr: '' };
    return { status: 1, error: { code: 'ENOENT' }, stdout: '', stderr: '' };
  });
  const p = probePlanningArchitectCli('codex', 'ru');
  assert.equal(p.ok, false);
  assert.equal(p.configured, false);
  setPlanningArchitectCliSpawnForTests(null);
});

test('probe: a failed version command is not treated as a working CLI', () => {
  setPlanningArchitectCliSpawnForTests((cmd) => {
    if (cmd === 'where.exe') return { status: 1, stdout: '', stderr: '' };
    return { status: 1, stdout: 'Codex', stderr: 'Configuration error' };
  });
  try {
    const p = probePlanningArchitectCli('codex', 'ru');
    assert.equal(p.ok, false);
    assert.equal(p.configured, false);
  } finally { setPlanningArchitectCliSpawnForTests(null); }
});

test('cursor channel: missing CLI → route not configured', () => {
  setPlanningArchitectCliSpawnForTests((cmd, args, opts) => {
    if (cmd === 'where.exe') return { status: 1, stdout: '', stderr: '' };
    return { status: 1, error: { code: 'ENOENT' }, stdout: '', stderr: '' };
  });
  const r = runPlanningArchitectCli({ channel: 'cursor', text: 'привет', lang: 'ru' });
  assert.equal(r.ok, false);
  assert.match(r.message, /не найден на этом компьютере/i);
  setPlanningArchitectCliSpawnForTests(null);
});

test('codex channel: buildArgs avoid deprecated --full-auto', () => {
  setPlanningArchitectCliSpawnForTests((cmd, args, opts) => {
    assert.ok(!args.includes('--full-auto'), 'codex exec no longer accepts --full-auto');
    if (args?.[0] === 'exec') {
      // codex-cli 0.164.0 rejects --sandbox together with --approve-for-me (exit 2);
      // --approve-for-me alone already uses the workspace-write sandbox.
      assert.ok(!args.includes('--sandbox'), 'codex exec rejects --sandbox together with --approve-for-me');
      assert.ok(args.includes('--approve-for-me'));
      assert.ok(!args.some(value => /danger-full-access|approval_policy="never"/.test(value)));
    }
    const name = String(cmd).toLowerCase();
    if (name.includes('codex')) {
      if (args?.[0] === '--version') return { status: 0, stdout: '1', stderr: '' };
      if (args?.[0] === 'exec') {
        assert.equal(typeof opts?.input, 'string');
        return { status: 0, stdout: 'OK', stderr: '' };
      }
      return { status: 0, stdout: 'C:\\bin\\codex.exe', stderr: '' };
    }
  if (name.includes('where')) return { status: 0, stdout: 'C:\\bin\\codex.exe', stderr: '' };
    return { status: 1, stdout: '', stderr: '' };
  });
  const r = runPlanningArchitectCli({ channel: 'codex', text: 'ping', lang: 'ru', architectMode: 'work' });
  assert.equal(r.ok, true);
  assert.equal(r.source, 'codex');
  setPlanningArchitectCliSpawnForTests(null);
});

test('planning CLI success returns voiceTiming durations without reply text', () => {
  setPlanningArchitectCliSpawnForTests((cmd, args) => {
    if (args?.[0] === '--version') return { status: 0, stdout: '1', stderr: '' };
    return { status: 0, stdout: 'hello', stderr: '' };
  });
  try {
    const r = runPlanningArchitectCli({ channel: 'cursor', text: 'ping', lang: 'en', architectMode: 'work' });
    assert.equal(r.ok, true);
    assert.ok(r.voiceTiming);
    assert.equal(typeof r.voiceTiming.dCliStartMs, 'number');
    assert.equal(typeof r.voiceTiming.dAnswerMs, 'number');
    assert.equal(r.voiceTiming.transcript, undefined);
    // Sync path has no streaming, so no first-output duration may be reported.
    assert.equal(r.voiceTiming.dFirstOutputMs, undefined);
  } finally {
    setPlanningArchitectCliSpawnForTests(null);
  }
});

test('codex channel returns only the final message file, not CLI logs', () => {
  setPlanningArchitectCliSpawnForTests((cmd, args) => {
    if (args?.[0] === '--version') return { status: 0, stdout: '1', stderr: '' };
    if (args?.[0] === 'exec') {
      const flag = args.indexOf('--output-last-message');
      assert.ok(flag >= 0);
      fs.writeFileSync(args[flag + 1], 'Короткий ответ.', 'utf8');
      return { status: 0, stdout: 'Working...', stderr: 'reading prompt from stdin\n' };
    }
    return { status: 0, stdout: 'C:\\bin\\codex.exe', stderr: '' };
  });
  try {
    const r = runPlanningArchitectCli({ channel: 'codex', text: 'ping', lang: 'ru', architectMode: 'work' });
    assert.equal(r.ok, true);
    assert.equal(r.reply, 'Короткий ответ.');
  } finally { setPlanningArchitectCliSpawnForTests(null); }
});

test('async CLI worker handles an unsupported route', async () => {
  const r = await runPlanningArchitectCliAsync({ channel: 'unknown', text: 'ping', lang: 'ru' });
  assert.equal(r.ok, false);
  assert.match(r.message, /маршрут не настроен/i);
});

test('meta-architect variant injects authority prompt', () => {
  setPlanningArchitectCliSpawnForTests((cmd, args, opts) => {
    const name = String(cmd).toLowerCase();
    if (name.includes('where')) return { status: 0, stdout: 'C:\\bin\\agent.exe', stderr: '' };
    if (args?.[0] === '--version' || args?.[0] === '-V') return { status: 0, stdout: '1', stderr: '' };
    const prompt = args?.includes?.('-p') ? args[args.length - 1] : opts?.input;
    assert.match(String(prompt || ''), /МЕТА-АРХИТЕКТОРА|meta-architect/i);
    assert.match(String(prompt || ''), /OWNER-BLOCKED/);
    return { status: 0, stdout: 'ok', stderr: '' };
  });
  const r = runPlanningArchitectCli({ channel: 'cursor', text: 'ping', lang: 'ru', variant: 'meta-architect' });
  assert.equal(r.ok, true);
  setPlanningArchitectCliSpawnForTests(null);
});

test('planning CLI passes project MCP scope in child environment', () => {
  setPlanningArchitectCliSpawnForTests((cmd, args, opts) => {
    const name = String(cmd).toLowerCase();
    if (name.includes('where')) return { status: 0, stdout: 'C:\\bin\\codex.exe', stderr: '' };
    if (args?.[0] === '--version') return { status: 0, stdout: '1', stderr: '' };
    assert.equal(opts.env.VABES_MCP_ALLOWED_PROJECTS, 'vabes,luna');
    assert.equal(opts.env.VABES_MCP_STATUS_PROJECTS, '*');
    assert.equal(opts.env.VABES_MCP_KNOWLEDGE_ROOT, opts.cwd);
    return { status: 0, stdout: 'OK', stderr: '' };
  });
  try {
    const r = runPlanningArchitectCli({ channel: 'codex', text: 'ping', lang: 'ru', architectMode: 'work', architectThread: 'architect',
      architectScope: { mode: 'multi', keys: ['vabes', 'luna'], labels: ['Vabes', 'Луна'] } });
    assert.equal(r.ok, true);
  } finally { setPlanningArchitectCliSpawnForTests(null); }
});

test('Claude prompt injects MCP status guidance; Cursor and Codex do not', () => {
  const owlDir = fs.mkdtempSync(path.join(os.tmpdir(), 'vabes-architect-owl-'));
  const statusRu = 'Не спрашивай у владельца ключи и номера';
  const statusEn = 'Do not ask the owner for keys or numbers';
  const scopeRu = 'Контекст: ТОЛЬКО проект';
  const scopeEn = 'Scope: ONLY project';
  const cases = [
    { channel: 'claude', lang: 'ru', architectMode: 'advice', expectStatus: true, scopeMark: scopeRu },
    { channel: 'claude', lang: 'en', architectMode: 'work', expectStatus: true, scopeMark: scopeEn, statusMark: statusEn },
    { channel: 'cursor', lang: 'ru', architectMode: 'advice', expectStatus: false },
    { channel: 'codex', lang: 'ru', architectMode: 'work', expectStatus: false },
    { channel: 'claude', lang: 'ru', architectMode: 'work', variant: 'owl', expectStatus: false },
  ];
  try {
    for (const row of cases) {
      let seenPrompt = '';
      let seenArgs = [];
      setPlanningArchitectCliSpawnForTests((cmd, args, opts) => {
        seenArgs = args || [];
        const name = String(cmd).toLowerCase();
        if (cmd === 'where.exe' || name.includes('where')) {
          const exe = row.channel === 'claude' ? 'C:\\bin\\claude.exe' : row.channel === 'codex' ? 'C:\\bin\\codex.exe' : 'C:\\bin\\agent.exe';
          return { status: 0, stdout: exe, stderr: '' };
        }
        if (args?.[0] === '--version' || args?.[0] === '-V') return { status: 0, stdout: '1', stderr: '' };
        seenPrompt = String(opts?.input || args?.at(-1) || '');
        if (row.channel === 'claude' && !row.variant) {
          return { status: 0, stdout: JSON.stringify({ type: 'result', result: 'ok', session_id: 's', apiKeySource: 'none' }), stderr: '' };
        }
        return { status: 0, stdout: 'ok', stderr: '' };
      });
      const scope = row.expectStatus
        ? { mode: 'single', keys: ['vabes'], labels: ['Vabes'] }
        : undefined;
      const r = runPlanningArchitectCli({
        channel: row.channel,
        text: 'ping',
        lang: row.lang || 'ru',
        architectMode: row.architectMode,
        variant: row.variant,
        owlDir,
        architectThread: 'architect',
        architectScope: scope,
      });
      assert.equal(r.ok, true, row.channel);
      if (row.expectStatus) {
        assert.match(seenPrompt, /vabes_board_status/);
        assert.match(seenPrompt, new RegExp(row.statusMark || statusRu));
        const scopeAt = seenPrompt.indexOf(row.scopeMark);
        const statusAt = seenPrompt.lastIndexOf('vabes_board_status');
        assert.ok(scopeAt >= 0 && statusAt > scopeAt, 'status guidance follows scope lines');
        assert.match(seenPrompt.slice(statusAt), /\nping\s*$/);
      } else {
        assert.doesNotMatch(seenPrompt, /vabes_board_status/);
        if (row.channel === 'claude' && row.variant === 'owl') {
          assert.ok(!seenArgs.includes('--mcp-config'), 'owl voice must not receive architect MCP config');
        }
      }
    }
  } finally {
    fs.rmSync(owlDir, { recursive: true, force: true });
    setPlanningArchitectCliSpawnForTests(null);
  }
});

test('chief architect child env keeps status star across scope modes and CLI modes', () => {
  const table = [
    { mode: 'single', keys: ['vabes'], work: 'vabes', architectMode: 'advice', channel: 'codex' },
    { mode: 'single', keys: ['vabes'], work: 'vabes', architectMode: 'work', channel: 'claude' },
    { mode: 'multi', keys: ['vabes', 'luna'], work: 'vabes,luna', architectMode: 'work', channel: 'codex' },
    { mode: 'multi', keys: ['vabes', 'luna'], work: 'vabes,luna', architectMode: 'advice', channel: 'cursor' },
    { mode: 'all', keys: ['vabes', 'luna', 'webmoon'], work: 'vabes,luna,webmoon', architectMode: 'advice', channel: 'cursor' },
    { mode: 'all', keys: ['vabes', 'luna', 'webmoon'], work: 'vabes,luna,webmoon', architectMode: 'work', channel: 'claude' },
  ];
  for (const row of table) {
    setPlanningArchitectCliSpawnForTests((cmd, args, opts) => {
      const name = String(cmd).toLowerCase();
      if (cmd === 'where.exe' || name.includes('where')) {
        const exe = row.channel === 'claude' ? 'C:\\bin\\claude.exe' : row.channel === 'codex' ? 'C:\\bin\\codex.exe' : 'C:\\bin\\agent.exe';
        return { status: 0, stdout: exe, stderr: '' };
      }
      if (args?.[0] === '--version' || args?.[0] === '-V') return { status: 0, stdout: '1', stderr: '' };
      if (row.channel === 'codex' && row.architectMode === 'advice') {
        const joined = (args || []).join('\n');
        assert.ok(joined.includes("mcp_servers.vabes.env.VABES_MCP_STATUS_PROJECTS='*'"), row.mode);
        assert.ok(joined.includes(`mcp_servers.vabes.env.VABES_MCP_ALLOWED_PROJECTS='${row.work}'`), row.mode);
        assert.ok(joined.includes("mcp_servers.vabes.env.VABES_MCP_TOOLSET='read-only'"), row.mode);
        assert.equal(opts.env.VABES_MCP_ALLOWED_PROJECTS, undefined, row.mode);
      } else if (row.channel === 'cursor' && row.architectMode === 'advice') {
        assert.ok((args || []).includes('--workspace'), row.mode);
        assert.ok((args || []).includes('--add-dir'), row.mode);
        assert.equal(opts.env.VABES_MCP_ALLOWED_PROJECTS, undefined, row.mode);
        assert.notEqual(opts.env.USERPROFILE, process.env.USERPROFILE);
      } else {
        assert.equal(opts.env.VABES_MCP_STATUS_PROJECTS, '*', row.mode);
        assert.equal(opts.env.VABES_MCP_ALLOWED_PROJECTS, row.work, row.mode);
      }
      if (row.channel === 'claude') {
        return { status: 0, stdout: JSON.stringify({ type: 'result', result: 'ok', session_id: 's', apiKeySource: 'none' }), stderr: '' };
      }
      return { status: 0, stdout: 'ok', stderr: '' };
    });
    try {
      const r = runPlanningArchitectCli({
        channel: row.channel,
        text: 'ping',
        lang: 'ru',
        architectMode: row.architectMode,
        architectThread: 'architect',
        architectScope: { mode: row.mode, keys: row.keys, labels: row.keys },
        owlDir: fs.mkdtempSync(path.join(os.tmpdir(), 'vabes-architect-owl-')),
      });
      assert.equal(r.ok, true, row.mode);
    } finally { setPlanningArchitectCliSpawnForTests(null); }
  }
});

test('a project architect child is bound to its own project; without a project there is no MCP at all', () => {
  const owlDir = fs.mkdtempSync(path.join(os.tmpdir(), 'vabes-architect-owl-'));
  const workdir = fs.mkdtempSync(path.join(os.tmpdir(), 'vabes-architect-project-'));
  const seen = [];
  setPlanningArchitectCliSpawnForTests((cmd, args, opts) => {
    if (cmd === 'where.exe' || String(cmd).toLowerCase().includes('where')) return { status: 0, stdout: 'C:\bin\claude.exe', stderr: '' };
    if (args?.[0] === '--version' || args?.[0] === '-V') return { status: 0, stdout: '1', stderr: '' };
    seen.push({ args, env: opts.env });
    return { status: 0, stdout: 'ok', stderr: '' };
  });
  try {
    // Several keys selected and no chief thread: only the chat's own project counts.
    const scope = { mode: 'multi', keys: ['luna', 'vabes'], labels: ['Луна', 'Vabes'] };
    for (const architectThread of ['project-architect', 'lane-3', undefined]) {
      runPlanningArchitectCli({ channel: 'claude', text: 'ping', owlDir, workdir, projectKey: 'luna', architectThread, architectScope: scope });
    }
    runPlanningArchitectCli({ channel: 'claude', text: 'ping', owlDir, workdir, architectThread: 'project-architect', architectScope: scope });
    for (const run of seen.slice(0, 3)) {
      assert.equal(run.env.VABES_MCP_ALLOWED_PROJECTS, 'luna');
      assert.equal(run.env.VABES_MCP_STATUS_PROJECTS, 'luna');
      assert.equal(run.env.VABES_MCP_WORKSPACE_PROJECT, 'luna');
      assert.equal(run.env.VABES_MCP_KNOWLEDGE_ROOT, workdir);
      const config = JSON.parse(fs.readFileSync(run.args[run.args.indexOf('--mcp-config') + 1], 'utf8'));
      assert.equal(config.mcpServers.vabes.env.VABES_MCP_STATUS_PROJECTS, 'luna');
    }
    assert.equal(seen[3].args.includes('--mcp-config'), false);
    assert.equal(seen[3].env.VABES_MCP_ALLOWED_PROJECTS, process.env.VABES_MCP_ALLOWED_PROJECTS);
    assert.equal(seen[3].env.VABES_MCP_STATUS_PROJECTS, process.env.VABES_MCP_STATUS_PROJECTS);
  } finally {
    setPlanningArchitectCliSpawnForTests(null);
    fs.rmSync(owlDir, { recursive: true, force: true });
    fs.rmSync(workdir, { recursive: true, force: true });
  }
});

test('a project-bound call whose requested folder is gone or is not a folder starts nothing; the chief is not affected', () => {
  const owlDir = fs.mkdtempSync(path.join(os.tmpdir(), 'vabes-architect-owl-'));
  const gone = path.join(owlDir, 'no-such-project-folder');
  const aFile = path.join(owlDir, 'a-file');
  fs.writeFileSync(aFile, 'x');
  const calls = [];
  setPlanningArchitectCliSpawnForTests((cmd, args, opts) => {
    calls.push({ cmd, args, cwd: opts?.cwd, env: opts?.env });
    if (cmd === 'where.exe' || String(cmd).toLowerCase().includes('where')) return { status: 0, stdout: 'C:\\bin\\claude.exe', stderr: '' };
    if (args?.[0] === '--version' || args?.[0] === '-V') return { status: 0, stdout: '1', stderr: '' };
    return { status: 0, stdout: 'ok', stderr: '' };
  });
  try {
    // `.` exists as a directory for this process; a relative path is still not a registered folder.
    for (const workdir of [gone, aFile, 'relative/folder', '.']) {
      for (const architectThread of ['project-architect', 'lane-3', undefined]) {
        const r = runPlanningArchitectCli({ channel: 'claude', text: 'ping', lang: 'en', owlDir, workdir, projectKey: 'luna', architectThread });
        assert.deepEqual([r.ok, r.class], [false, 'missing-folder'], workdir);
        assert.match(r.message, /project folder is not available/);
      }
    }
    // Nothing was resolved or started, not even a version probe, and no MCP config was written.
    assert.deepEqual(calls, []);
    assert.equal(fs.existsSync(path.join(owlDir, 'config')), false);

    // A bound call that requests no folder keeps the old fallback directory and gets no MCP scope:
    // the fallback directory is never bound to the project's key.
    const noFolder = runPlanningArchitectCli({ channel: 'claude', text: 'ping', owlDir, projectKey: 'luna', architectThread: 'project-architect' });
    assert.equal(noFolder.ok, true);
    assert.equal(calls.at(-1).args.includes('--mcp-config'), false);
    assert.equal(calls.at(-1).env.VABES_MCP_WORKSPACE_PROJECT, process.env.VABES_MCP_WORKSPACE_PROJECT);
    assert.equal(calls.at(-1).env.VABES_MCP_KNOWLEDGE_ROOT, process.env.VABES_MCP_KNOWLEDGE_ROOT);

    // The chief keeps its repository binding whatever folder was passed.
    const chief = runPlanningArchitectCli({ channel: 'claude', text: 'ping', owlDir, workdir: gone, projectKey: 'luna', architectThread: 'architect',
      architectScope: { mode: 'single', keys: ['vabes'], labels: ['Vabes'] } });
    assert.equal(chief.ok, true);
    const run = calls.at(-1);
    assert.equal(run.env.VABES_MCP_WORKSPACE_PROJECT, 'vabes');
    assert.equal(run.env.VABES_MCP_KNOWLEDGE_ROOT, run.cwd);
    assert.notEqual(run.cwd, gone);
  } finally {
    setPlanningArchitectCliSpawnForTests(null);
    fs.rmSync(owlDir, { recursive: true, force: true });
  }
});

test('a bound folder that goes away while the CLI is being resolved stops the call before the CLI starts', () => {
  const owlDir = fs.mkdtempSync(path.join(os.tmpdir(), 'vabes-architect-owl-'));
  const workdir = fs.mkdtempSync(path.join(os.tmpdir(), 'vabes-architect-project-'));
  const started = [];
  setPlanningArchitectCliSpawnForTests((cmd, args, opts) => {
    if (cmd === 'where.exe' || String(cmd).toLowerCase().includes('where')) {
      // The folder is there at the first check and gone by the time the executable is known.
      fs.rmSync(workdir, { recursive: true, force: true });
      return { status: 0, stdout: 'C:\\bin\\claude.exe', stderr: '' };
    }
    if (args?.[0] === '--version' || args?.[0] === '-V') return { status: 0, stdout: '1', stderr: '' };
    started.push({ cmd, cwd: opts?.cwd });
    return { status: 0, stdout: 'must not run', stderr: '' };
  });
  try {
    const r = runPlanningArchitectCli({ channel: 'claude', text: 'ping', lang: 'en', owlDir, workdir, projectKey: 'luna', architectThread: 'project-architect' });
    assert.deepEqual([r.ok, r.class], [false, 'missing-folder']);
    assert.deepEqual(started, []);
  } finally {
    setPlanningArchitectCliSpawnForTests(null);
    fs.rmSync(owlDir, { recursive: true, force: true });
    fs.rmSync(workdir, { recursive: true, force: true });
  }
});

test('the worker path refuses a bound call with a missing folder before it resolves any CLI', async () => {
  const gone = path.join(os.tmpdir(), 'vabes-no-such-project-folder-' + process.pid);
  const probes = [];
  setPlanningArchitectCliSpawnForTests(null);
  setPlanningArchitectCliExecFileForTests((file, args, options, callback) => {
    probes.push(file);
    callback(Object.assign(new Error('not resolved in this test'), { code: 'ENOENT' }), '', '');
  });
  try {
    const r = await runPlanningArchitectCliAsync({ channel: 'claude', text: 'ping', lang: 'en', workdir: gone, projectKey: 'luna', architectThread: 'project-architect' });
    assert.deepEqual([r.ok, r.class], [false, 'missing-folder']);
    assert.deepEqual(probes, []);
  } finally {
    setPlanningArchitectCliExecFileForTests(null);
  }
});

test('cursor channel: success stdout', () => {
  setPlanningArchitectCliSpawnForTests((cmd, args) => {
    const name = String(cmd).toLowerCase();
    if (name.includes('agent') || name.includes('where')) {
      if (args?.[0] === '--version') return { status: 0, stdout: '1.0', stderr: '' };
      if (Array.isArray(args) && args.includes('-p')) {
        return { status: 0, stdout: 'План на завтра: шаг 1.', stderr: '' };
      }
      if (name.includes('where')) return { status: 0, stdout: 'C:\\bin\\agent.exe', stderr: '' };
      return { status: 0, stdout: 'C:\\bin\\agent.exe', stderr: '' };
    }
    return { status: 1, stdout: '', stderr: '' };
  });
  const r = runPlanningArchitectCli({ channel: 'cursor', text: 'что дальше?', lang: 'ru' });
  assert.equal(r.ok, true);
  assert.equal(r.source, 'cursor');
  assert.match(r.reply, /План на завтра/);
  setPlanningArchitectCliSpawnForTests(null);
});

test('bound Claude Code returns a session ID and resumes that exact session', () => {
  const id = '11111111-1111-4111-8111-111111111111';
  let turns = 0;
  setPlanningArchitectCliSpawnForTests((cmd, args, opts) => {
    if (cmd === 'where.exe') return { status: 0, stdout: 'C:\\bin\\claude.exe', stderr: '' };
    if (args?.[0] === '--version') return { status: 0, stdout: '1', stderr: '' };
    assert.ok(args.includes('--output-format'));
    assert.equal(args[args.indexOf('--output-format') + 1], 'json');
    assert.match(String(opts?.input || ''), /first|second/);
    if (turns === 0) assert.ok(!args.includes('--resume'));
    else assert.equal(args[args.indexOf('--resume') + 1], id);
    turns += 1;
    return { status: 0, stdout: JSON.stringify({ type: 'result', result: `turn ${turns}`, session_id: id, apiKeySource: 'none' }), stderr: '' };
  });
  try {
    const first = runPlanningArchitectCli({ channel: 'claude', text: 'first', claudeBound: true });
    const second = runPlanningArchitectCli({ channel: 'claude', text: 'second', claudeBound: true, claudeSessionId: id });
    assert.equal(first.reply, 'turn 1');
    assert.equal(second.reply, 'turn 2');
    assert.equal(second.sessionId, id);
  } finally { setPlanningArchitectCliSpawnForTests(null); }
});

test('CLI prompt includes prior messages while keeping the new request separate', () => {
  setPlanningArchitectCliSpawnForTests((cmd, args) => {
    const name = String(cmd).toLowerCase();
    if (name.includes('where')) return { status: 0, stdout: 'C:\\bin\\agent.exe', stderr: '' };
    if (args?.[0] === '--version') return { status: 0, stdout: '1', stderr: '' };
    const prompt = args.at(-1);
    assert.match(prompt, /Owner: Earlier goal/);
    assert.match(prompt, /Assistant: Earlier answer/);
    assert.match(prompt, /Current request/);
    return { status: 0, stdout: 'ok', stderr: '' };
  });
  try {
    assert.equal(runPlanningArchitectCli({ channel: 'cursor', text: 'Current request',
      history: [{ role: 'user', text: 'Earlier goal' }, { role: 'owl', text: 'Earlier answer' }] }).ok, true);
  } finally { setPlanningArchitectCliSpawnForTests(null); }
});

test('planning CLI failure classifies usage conflict and writes journal', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'vabes-aud01-journal-'));
  const logPath = path.join(tmpDir, 'architect-channel.log');
  setArchitectChannelJournalPathForTests(logPath);
  const stderr = "error: the argument '--sandbox <SANDBOX_MODE>' cannot be used with '--approve-for-me'";
  const secret = 'sk-ant-api03-secret-fixture-value-abcdefghijklmnop';
  setPlanningArchitectCliSpawnForTests((cmd, args) => {
    const name = String(cmd).toLowerCase();
    if (name.includes('where')) return { status: 0, stdout: 'C:\\bin\\codex.exe', stderr: '' };
    if (args?.[0] === '--version') return { status: 0, stdout: '1', stderr: '' };
    if (args?.[0] === 'exec') {
      return { status: 2, stdout: '', stderr: `${stderr}\n${secret}` };
    }
    return { status: 0, stdout: 'C:\\bin\\codex.exe', stderr: '' };
  });
  try {
    const r = runPlanningArchitectCli({ channel: 'codex', text: 'ping', lang: 'ru', projectKey: 'vabes' });
    assert.equal(r.ok, false);
    assert.equal(r.class, 'usage');
    assert.match(r.message, /неверными параметрами/i);
    assert.doesNotMatch(r.detail || '', /sk-ant-api03/);
    const row = JSON.parse(fs.readFileSync(logPath, 'utf8').trim());
    assert.equal(row.ok, false);
    assert.equal(row.class, 'usage');
    assert.equal(row.projectKey, 'vabes');
    assert.doesNotMatch(row.detail, /sk-ant-api03/);
  } finally {
    setPlanningArchitectCliSpawnForTests(null);
    setArchitectChannelJournalPathForTests(null);
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('project luna uses registry workdir as spawn cwd', () => {
  const lunaDir = path.join(os.tmpdir(), 'vabes-luna-cli-' + Date.now());
  fs.mkdirSync(lunaDir, { recursive: true });
  setPlanningArchitectCliSpawnForTests((cmd, args, opts) => {
    const name = String(cmd).toLowerCase();
    if (name.includes('where')) return { status: 0, stdout: 'C:\\bin\\agent.exe', stderr: '' };
    if (args?.[0] === '--version' || args?.[0] === '-V') return { status: 0, stdout: '1', stderr: '' };
    assert.equal(opts.cwd, lunaDir);
    return { status: 0, stdout: 'ok', stderr: '' };
  });
  try {
    const r = runPlanningArchitectCli({
      channel: 'cursor',
      text: 'Current request',
      workdir: lunaDir,
      projectKey: 'luna',
    });
    assert.equal(r.ok, true);
  } finally {
    setPlanningArchitectCliSpawnForTests(null);
    fs.rmSync(lunaDir, { recursive: true, force: true });
  }
});

test('Claude, Cursor, and Codex receive the same named-chat checkpoint', () => {
  const checkpoint = 'BEGIN VABES CONVERSATION PASSPORT\n| Goal: Module-A [message:p-100]\nEND VABES CONVERSATION PASSPORT';
  const seen = [];
  const exe = { claude: 'C:\\bin\\claude.exe', cursor: 'C:\\bin\\agent.exe', codex: 'C:\\bin\\codex.exe' };
  let active = 'claude';
  setPlanningArchitectCliSpawnForTests((cmd, args, opts) => {
    if (String(cmd).toLowerCase().includes('where')) return { status: 0, stdout: exe[active], stderr: '' };
    if (args?.[0] === '--version' || args?.[0] === '-V') return { status: 0, stdout: '1', stderr: '' };
    const prompt = args?.[0] === 'exec' || String(cmd).toLowerCase().includes('claude') ? opts?.input : args?.at(-1);
    assert.match(String(prompt), /Goal: Module-A \[message:p-100\]/);
    assert.match(String(prompt), /Current request/);
    seen.push(prompt);
    return { status: 0, stdout: 'ok', stderr: '' };
  });
  try {
    for (const channel of ['claude', 'cursor', 'codex']) {
      active = channel;
      assert.equal(runPlanningArchitectCli({ channel, text: 'Current request', passportContext: checkpoint, architectMode: channel === 'codex' ? 'work' : 'advice' }).ok, true);
    }
    assert.equal(seen.length, 3);
    assert.equal(seen[0].includes(checkpoint), true);
    assert.equal(seen[1].includes(checkpoint), true);
    assert.equal(seen[2].includes(checkpoint), true);
  } finally { setPlanningArchitectCliSpawnForTests(null); }
});

test('prompt with shell metacharacters reaches Claude stdin unchanged', () => {
  const payload = 'Create probe & echo hacked & end';
  setPlanningArchitectCliSpawnForTests((cmd, args, opts) => {
    if (String(cmd).toLowerCase().includes('where')) return { status: 0, stdout: 'C:\\bin\\claude.exe', stderr: '' };
    if (args?.[0] === '--version') return { status: 0, stdout: '1', stderr: '' };
    assert.equal(opts.shell, false);
    assert.match(String(opts.input || ''), /& echo hacked &/);
    return { status: 0, stdout: 'advice-only', stderr: '' };
  });
  try {
    const r = runPlanningArchitectCli({ channel: 'claude', text: payload, lang: 'en' });
    assert.equal(r.ok, true);
  } finally { setPlanningArchitectCliSpawnForTests(null); }
});

test('architectModel is passed as argv and echoed in reply metadata', () => {
  const tmp = path.join(os.tmpdir(), `vabes-journal-${Date.now()}.log`);
  setArchitectChannelJournalPathForTests(tmp);
  setPlanningArchitectCliSpawnForTests((cmd, args, opts) => {
    if (String(cmd).toLowerCase().includes('where')) return { status: 0, stdout: 'C:\\bin\\codex.exe', stderr: '' };
    if (args?.[0] === '--version' || args?.[0] === '-V') return { status: 0, stdout: '1', stderr: '' };
    assert.equal(args.includes('-m'), true);
    assert.equal(args[args.indexOf('-m') + 1], 'gpt-6-astra');
    assert.notEqual(opts.shell, true);
    return { status: 0, stdout: 'done', stderr: '' };
  });
  try {
    const r = runPlanningArchitectCli({ channel: 'codex', text: 'ping', architectModel: 'gpt-6-astra' });
    assert.equal(r.ok, true);
    assert.equal(r.model, 'gpt-6-astra');
    assert.equal(r.answeredBy, 'codex');
    const line = JSON.parse(fs.readFileSync(tmp, 'utf8').trim().split('\n').pop());
    assert.equal(line.model, 'gpt-6-astra');
    assert.equal(line.answeredBy, 'codex');
  } finally {
    setPlanningArchitectCliSpawnForTests(null);
    setArchitectChannelJournalPathForTests(null);
    try { fs.unlinkSync(tmp); } catch {}
  }
});

test('cursor .cmd without native entry is not-installed', () => {
  setPlanningArchitectCliSpawnForTests((cmd) => {
    if (String(cmd).toLowerCase().includes('where')) return { status: 0, stdout: 'C:\\bin\\agent.cmd', stderr: '' };
    if (String(cmd).toLowerCase().includes('agent.cmd')) return { status: 0, stdout: '1', stderr: '' };
    assert.fail('should not spawn');
  });
  try {
    if (process.platform !== 'win32') return;
    const r = runPlanningArchitectCli({ channel: 'cursor', text: 'hello', lang: 'en' });
    assert.equal(r.ok, false);
    assert.equal(r.class, 'not-installed');
  } finally { setPlanningArchitectCliSpawnForTests(null); }
});
