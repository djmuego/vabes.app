import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import {
  probePlanningArchitectCli,
  runPlanningArchitectCli,
  setPlanningArchitectCliSpawnForTests,
} from './planning-architect-cli.mjs';

after(() => setPlanningArchitectCliSpawnForTests(null));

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

test('cursor channel: success stdout', () => {
  setPlanningArchitectCliSpawnForTests((cmd, args) => {
    if (cmd === 'where.exe' || cmd === 'agent') {
      if (args?.[0] === '--version') return { status: 0, stdout: '1.0', stderr: '' };
      if (Array.isArray(args) && args.includes('-p')) {
        return { status: 0, stdout: 'План на завтра: шаг 1.', stderr: '' };
      }
      return { status: 0, stdout: 'C:\\bin\\agent.exe', stderr: '' };
    }
    return { status: 0, stdout: '', stderr: '' };
  });
  const r = runPlanningArchitectCli({ channel: 'cursor', text: 'что дальше?', lang: 'ru' });
  assert.equal(r.ok, true);
  assert.equal(r.source, 'cursor');
  assert.match(r.reply, /План на завтра/);
  setPlanningArchitectCliSpawnForTests(null);
});
