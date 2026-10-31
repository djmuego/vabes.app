import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createManagedCycleFiles, buildCodexInvocation, cleanProviderEnvironment, runManagedCycle } from './managed-loop.mjs';
fs.mkdirSync(path.join(process.cwd(), '.tmp'), { recursive: true });

function fixture(prompt = 'Implement the requested example') {
  const dir = fs.mkdtempSync(path.join(process.cwd(), '.tmp', 'managed-test-')), project = path.join(dir, 'project'), cycle = path.join(dir, 'private', 'cycle'); fs.mkdirSync(project);
  createManagedCycleFiles({ directory: cycle, projectFolder: project, provider: 'codex', role: 'coder', prompt, findExecutable: () => 'fake-codex.exe' });
  return { dir, project, cycle, config: JSON.parse(fs.readFileSync(path.join(cycle, 'config.json'))), start() { fs.unlinkSync(path.join(cycle, 'STOP')); } };
}
test('creation is stopped, private, and never modifies the selected project', () => {
  const f = fixture(); assert.deepEqual(fs.readdirSync(f.project), []); assert.ok(fs.existsSync(path.join(f.cycle, 'STOP'))); assert.match(fs.readFileSync(path.join(f.cycle, 'queue.md'), 'utf8'), /- \[ \]/);
  const args = buildCodexInvocation(f.config, path.join(f.cycle, 'answer.md')); assert.ok(args.includes('workspace-write')); assert.equal(args.at(-1), '-'); assert.ok(args.includes('forced_login_method="chatgpt"'));
  assert.ok(!args.some(a => /dangerously|full-auto|ignore-rules|bypass|approve-for-me/.test(a)));
  assert.deepEqual(cleanProviderEnvironment({ PATH: 'tools', OPENAI_API_KEY: 'not-read', CODEX_API_KEY: 'not-read', OPENAI_BASE_URL: 'not-read' }), { PATH: 'tools' });
});
test('a successful fake Codex result completes one queue entry and leaves compatible logs', async () => {
  const f = fixture(); f.start(); const invocations = []; let clock = Date.parse('2026-11-01T10:00:00Z');
  const result = await runManagedCycle({ directory: f.cycle, maxSteps: 1, findExecutable: () => 'fake-codex.exe', now: () => clock, sleep: async ms => { clock += ms; }, execute: async (exe, args, options) => {
    invocations.push(args); if (args[0] === 'login') return { code: 0, output: 'Logged in using ChatGPT' };
    assert.ok(options.input.includes('Complete this single queued task')); fs.writeFileSync(args[args.indexOf('--output-last-message') + 1], 'Verified fixture output\nRESULT: IMPLEMENT sample-task\n'); return { code: 0, output: 'safe fixture' };
  } });
  assert.equal(result.calls, 1); assert.equal(invocations.length, 2); assert.match(fs.readFileSync(path.join(f.cycle, 'queue.md'), 'utf8'), /- \[x\]/);
  assert.match(fs.readFileSync(path.join(f.cycle, 'logs', 'loop.log'), 'utf8'), /iteration 1 end exit=0 RESULT: IMPLEMENT sample-task/); assert.ok(!fs.existsSync(path.join(f.cycle, 'loop.pid')));
});
test('empty queues and initial STOP make no provider calls; duplicate locks do not launch', async () => {
  const f = fixture(''); const execute = () => { throw new Error('Provider must not run'); };
  assert.equal((await runManagedCycle({ directory: f.cycle, execute, maxSteps: 1 })).calls, 0); f.start(); assert.equal((await runManagedCycle({ directory: f.cycle, execute, sleep: async () => {}, maxSteps: 1 })).calls, 0);
  fs.writeFileSync(path.join(f.cycle, '.managed.lock'), JSON.stringify({ pid: 1234 })); assert.equal((await runManagedCycle({ directory: f.cycle, execute, isAlive: () => true })).alreadyRunning, true);
});
test('API-key authentication never reaches execution and real failures hold the queue', async () => {
  const f = fixture(); f.start(); let calls = 0;
  await runManagedCycle({ directory: f.cycle, maxSteps: 1, findExecutable: () => 'fake', execute: async () => { calls++; return { code: 0, output: 'Logged in using an API key' }; } });
  assert.equal(calls, 1); assert.match(fs.readFileSync(path.join(f.cycle, 'STOP'), 'utf8'), /API-key billing is disabled/);
  f.start(); await runManagedCycle({ directory: f.cycle, maxSteps: 1, findExecutable: () => 'fake', execute: async (_, args) => args[0] === 'login' ? { code: 0, output: 'ChatGPT' } : { code: 1, output: 'Executable error' } });
  assert.match(fs.readFileSync(path.join(f.cycle, 'STOP'), 'utf8'), /HOLD/); assert.match(fs.readFileSync(path.join(f.cycle, 'queue.md'), 'utf8'), /- \[ \]/);
});
test('explicit provider limits wait quietly and never manufacture successful work', async () => {
  const f = fixture(); f.start(); let clock = Date.parse('2026-11-01T10:00:00Z');
  const result = await runManagedCycle({ directory: f.cycle, maxSteps: 1, findExecutable: () => 'fake', now: () => clock, sleep: async ms => { clock += ms; }, execute: async (_, args) => args[0] === 'login' ? { code: 0, output: 'ChatGPT' } : { code: 1, output: 'Usage limit exceeded; retry after 120 seconds' } });
  assert.equal(result.calls, 1); assert.ok(!fs.existsSync(path.join(f.cycle, 'STOP'))); assert.match(fs.readFileSync(path.join(f.cycle, 'queue.md'), 'utf8'), /- \[ \]/); assert.match(fs.readFileSync(path.join(f.cycle, 'logs', 'loop.log'), 'utf8'), /RESULT: NONE/);
});
test('owner Stop during authentication prevents a new task, and changed queue lines are not marked done', async () => {
  const stopped = fixture(); stopped.start(); let jobs = 0;
  await runManagedCycle({ directory: stopped.cycle, maxSteps: 1, findExecutable: () => 'fake', execute: async () => { fs.writeFileSync(path.join(stopped.cycle, 'STOP'), 'owner stop'); return { code: 0, output: 'ChatGPT' }; } });
  assert.equal(jobs, 0); assert.ok(!/iteration \d+ start/.test(fs.readFileSync(path.join(stopped.cycle, 'logs', 'loop.log'), 'utf8')));
  const changed = fixture('Original task'); changed.start();
  await runManagedCycle({ directory: changed.cycle, maxSteps: 1, findExecutable: () => 'fake', sleep: async () => {}, execute: async (_, args) => { if (args[0] === 'login') return { code: 0, output: 'ChatGPT' }; jobs++; fs.writeFileSync(path.join(changed.cycle, 'queue.md'), '- [ ] Original task with new requirements\n'); fs.writeFileSync(args[args.indexOf('--output-last-message') + 1], 'RESULT: IMPLEMENT old-task'); return { code: 0, output: '' }; } });
  assert.match(fs.readFileSync(path.join(changed.cycle, 'queue.md'), 'utf8'), /^- \[ \] Original task with new requirements/m);
});
