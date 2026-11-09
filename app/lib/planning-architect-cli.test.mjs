import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  probePlanningArchitectCli,
  runPlanningArchitectCli,
  setPlanningArchitectCliSpawnForTests,
} from './planning-architect-cli.mjs';

after(() => setPlanningArchitectCliSpawnForTests(null));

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

test('cursor channel: missing CLI → route not configured', () => {
  setPlanningArchitectCliSpawnForTests((cmd, args, opts) => {
    if (cmd === 'where.exe') return { status: 1, stdout: '', stderr: '' };
    return { status: 1, error: { code: 'ENOENT' }, stdout: '', stderr: '' };
  });
  const r = runPlanningArchitectCli({ channel: 'cursor', text: 'привет', lang: 'ru' });
  assert.equal(r.ok, false);
  assert.match(r.message, /маршрут не настроен/i);
  setPlanningArchitectCliSpawnForTests(null);
});

test('codex channel: buildArgs avoid deprecated --full-auto', () => {
  setPlanningArchitectCliSpawnForTests((cmd, args, opts) => {
    assert.ok(!args.includes('--full-auto'), 'codex exec no longer accepts --full-auto');
    const name = String(cmd).toLowerCase();
    if (name.includes('codex')) {
      if (args?.[0] === '--version') return { status: 0, stdout: '1', stderr: '' };
      if (args?.[0] === 'exec') {
        assert.equal(typeof opts?.input, 'string');
        return { status: 0, stdout: 'OK', stderr: '' };
      }
      return { status: 0, stdout: 'C:\\bin\\codex.cmd', stderr: '' };
    }
  if (name.includes('where')) return { status: 0, stdout: 'C:\\bin\\codex.cmd', stderr: '' };
    return { status: 1, stdout: '', stderr: '' };
  });
  const r = runPlanningArchitectCli({ channel: 'codex', text: 'ping', lang: 'ru' });
  assert.equal(r.ok, true);
  assert.equal(r.source, 'codex');
  setPlanningArchitectCliSpawnForTests(null);
});

test('cursor channel: success stdout', () => {
  setPlanningArchitectCliSpawnForTests((cmd, args) => {
    const name = String(cmd).toLowerCase();
    if (name.includes('agent') || name.includes('where')) {
      if (args?.[0] === '--version') return { status: 0, stdout: '1.0', stderr: '' };
      if (Array.isArray(args) && args.includes('-p')) {
        return { status: 0, stdout: 'План на завтра: шаг 1.', stderr: '' };
      }
      if (name.includes('where')) return { status: 0, stdout: 'C:\\bin\\agent.cmd', stderr: '' };
      return { status: 0, stdout: 'C:\\bin\\agent.cmd', stderr: '' };
    }
    return { status: 1, stdout: '', stderr: '' };
  });
  const r = runPlanningArchitectCli({ channel: 'cursor', text: 'что дальше?', lang: 'ru' });
  assert.equal(r.ok, true);
  assert.equal(r.source, 'cursor');
  assert.match(r.reply, /План на завтра/);
  setPlanningArchitectCliSpawnForTests(null);
});
