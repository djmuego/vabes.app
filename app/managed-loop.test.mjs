import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createLegacyCodexManagedCycleFiles, buildCodexInvocation, buildClaudeInvocation, cleanProviderEnvironment, managedCompletionGate, runManagedCycle, captureProvider } from './managed-loop.mjs';
fs.mkdirSync(path.join(process.cwd(), '.tmp'), { recursive: true });

function fixture(prompt = 'Implement the requested example') {
  const dir = fs.mkdtempSync(path.join(process.cwd(), '.tmp', 'managed-test-')), project = path.join(dir, 'project'), cycle = path.join(dir, 'private', 'cycle'); fs.mkdirSync(project);
  createLegacyCodexManagedCycleFiles({ directory: cycle, projectFolder: project, provider: 'codex', role: 'coder', prompt, findExecutable: () => 'fake-codex.exe' });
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
    assert.ok(options.input.includes('Complete this single queued task')); fs.writeFileSync(args[args.indexOf('--output-last-message') + 1], 'Verified fixture output\nVALIDATION: PASS node --test fixture: 1 passed\nRESULT: IMPLEMENT sample-task\n'); return { code: 0, output: 'safe fixture' };
  } });
  assert.equal(result.calls, 1); assert.equal(invocations.length, 2); assert.match(fs.readFileSync(path.join(f.cycle, 'queue.md'), 'utf8'), /- \[x\]/);
  assert.match(fs.readFileSync(path.join(f.cycle, 'logs', 'loop.log'), 'utf8'), /iteration 1 end exit=0 RESULT: IMPLEMENT sample-task/); assert.ok(!fs.existsSync(path.join(f.cycle, 'loop.pid')));
});
test('PLAN, STATUS, partial and unvalidated output leave the managed task unfinished', async () => {
  const cases = [
    'VALIDATION: PASS review notes recorded\nRESULT: PLAN implementation pending',
    'VALIDATION: PASS review notes recorded\nRESULT: STATUS work in progress',
    'VALIDATION: PASS node --test fixture: 1 passed\nRESULT: IMPLEMENT partial patch',
    'RESULT: IMPLEMENT done without a check',
    'VALIDATION: PASS node --test fixture: 1 passed\nRESULT: IMPLEMENT task\nMore work remains',
  ];
  for (const answer of cases) {
    const f = fixture(); f.start();
    const result = await runManagedCycle({ directory: f.cycle, once: true, findExecutable: () => 'fake', execute: async (_, args) => {
      if (args[0] === 'login') return { code: 0, output: 'ChatGPT' };
      fs.writeFileSync(args[args.indexOf('--output-last-message') + 1], answer);
      return { code: 0, output: 'fake output' };
    } });
    assert.equal(result.calls, 1);
    assert.match(fs.readFileSync(path.join(f.cycle, 'queue.md'), 'utf8'), /- \[ \]/);
    assert.match(fs.readFileSync(path.join(f.cycle, 'STOP'), 'utf8'), /HOLD:/);
  }
  assert.equal(managedCompletionGate('VALIDATION: PASS node --test fixture: 1 passed\nRESULT: FIX task').complete, true);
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
  await runManagedCycle({ directory: changed.cycle, maxSteps: 1, findExecutable: () => 'fake', sleep: async () => {}, execute: async (_, args) => { if (args[0] === 'login') return { code: 0, output: 'ChatGPT' }; jobs++; fs.writeFileSync(path.join(changed.cycle, 'queue.md'), '- [ ] Original task with new requirements\n'); fs.writeFileSync(args[args.indexOf('--output-last-message') + 1], 'VALIDATION: PASS node --test fixture: 1 passed\nRESULT: IMPLEMENT old-task'); return { code: 0, output: '' }; } });
  assert.match(fs.readFileSync(path.join(changed.cycle, 'queue.md'), 'utf8'), /^- \[ \] Original task with new requirements/m);
});

test('one-shot execution runs at most one queued item and never pauses afterward', async () => {
  const f = fixture('First task');
  f.start();
  fs.appendFileSync(path.join(f.cycle, 'queue.md'), '- [ ] Second task\n');
  let jobs = 0;
  const result = await runManagedCycle({
    directory: f.cycle, once: true, findExecutable: () => 'fake',
    sleep: () => assert.fail('single iteration must not sleep'),
    execute: async (_, args, options) => {
      if (args[0] === 'login') return { code: 0, output: 'ChatGPT' };
      jobs++;
      options.onOutput('live fixture line\n');
      const answer = args[args.indexOf('--output-last-message') + 1];
      const transcript = answer.replace(/\.last\.md$/, '.log');
      assert.equal(fs.readFileSync(transcript, 'utf8'), 'live fixture line\n');
      fs.writeFileSync(answer, 'VALIDATION: PASS node --test fixture: 1 passed\nRESULT: IMPLEMENT first-task');
      return { code: 0, output: 'live fixture line\n' };
    },
  });
  assert.equal(result.calls, 1);
  assert.equal(jobs, 1);
  assert.match(fs.readFileSync(path.join(f.cycle, 'queue.md'), 'utf8'), /- \[x\] First task\n- \[ \] Second task/);
  assert.ok(!fs.existsSync(path.join(f.cycle, '.managed.lock')));
  assert.ok(!fs.existsSync(path.join(f.cycle, 'loop.pid')));
});

test('one-shot execution returns without sleeping for empty, capped, and quota-limited cycles', async () => {
  const empty = fixture('');
  const capped = fixture('Capped task');
  const quota = fixture('Quota-limited task');
  const now = new Date(2026, 10, 1, 12, 0).getTime();
  for (const f of [empty, capped, quota]) f.start();
  fs.writeFileSync(path.join(capped.cycle, 'config.json'), JSON.stringify({ ...capped.config, dailyMaxIterations: 1 }));
  fs.writeFileSync(path.join(capped.cycle, 'logs', 'loop.log'), '2026-11-01T11:00:00 iteration 1 end exit=0 RESULT: IMPLEMENT previous-task\n');
  const shared = { once: true, now: () => now, sleep: () => assert.fail('single iteration must not sleep'), findExecutable: () => 'fake' };
  for (const f of [empty, capped]) {
    assert.equal((await runManagedCycle({ ...shared, directory: f.cycle, execute: () => assert.fail('no provider expected') })).calls, 0);
  }
  const result = await runManagedCycle({
    ...shared, directory: quota.cycle, execute: async (_, args) => args[0] === 'login'
      ? { code: 0, output: 'ChatGPT' }
      : { code: 1, output: 'Usage limit exceeded; retry after 120 seconds' },
  });
  assert.equal(result.calls, 1);
  assert.match(fs.readFileSync(path.join(quota.cycle, 'queue.md'), 'utf8'), /- \[ \] Quota-limited task/);
});

test('a managed Claude cycle with project-file-tools starts one iteration', async () => {
  const dir = fs.mkdtempSync(path.join(process.cwd(), '.tmp', 'managed-claude-'));
  const project = path.join(dir, 'project');
  const cycle = path.join(dir, 'private', 'claude-cycle');
  fs.mkdirSync(project);
  fs.mkdirSync(path.join(cycle, 'logs'), { recursive: true });
  const config = {
    version: 1, managed: true, provider: 'claude', role: 'coder', projectFolder: project,
    model: '', name: '', dailyMaxIterations: 20, pauseBetweenIterationsSeconds: 60,
    iterationTimeoutMinutes: 30, sandbox: 'project-file-tools',
    command: 'claude --print (Claude subscription, project file tools)',
  };
  fs.writeFileSync(path.join(cycle, 'config.json'), JSON.stringify(config, null, 2) + '\n');
  fs.writeFileSync(path.join(cycle, 'queue.md'), '- [ ] Claude fixture task\n');
  fs.writeFileSync(path.join(cycle, 'STOP'), 'not started\n');
  fs.unlinkSync(path.join(cycle, 'STOP'));
  assert.deepEqual(buildClaudeInvocation(config).slice(0, 4), ['--print', '--output-format', 'text', '--no-session-persistence']);
  const result = await runManagedCycle({
    directory: cycle, once: true, maxSteps: 1, findExecutable: () => 'fake-claude.exe',
    execute: async (_, args) => {
      if (args[0] === '--version') return { code: 0, stdout: '2.1.314\n', output: '2.1.314\n' };
      if (args[0] === 'auth') return { code: 0, stdout: JSON.stringify({ loggedIn: true, authMethod: 'claude.ai' }), output: '' };
      return { code: 0, stdout: 'VALIDATION: PASS node --test ok\nRESULT: IMPLEMENT claude-fixture\n', output: '' };
    },
  });
  assert.equal(result.calls, 1);
  assert.match(fs.readFileSync(path.join(cycle, 'queue.md'), 'utf8'), /- \[x\]/);
});

test('provider capture emits live sanitized UTF-8 lines before exit', async () => {
  const dir = fs.mkdtempSync(path.join(process.cwd(), '.tmp', 'capture-test-'));
  const ack = path.join(dir, 'ack');
  const fixtureScript = [
    "const fs = require('node:fs');",
    "process.stdout.write('early\\n');",
    "process.stdout.write('sk-' + 'a'.repeat(10));",
    "const utf8 = Buffer.from('тест');",
    "process.stderr.write(utf8.subarray(0, 1));",
    "const deadline = setTimeout(() => process.exit(42), 4_000);",
    "const waitForAck = setInterval(() => {",
    "  if (!fs.existsSync(process.argv[1])) return;",
    "  clearTimeout(deadline); clearInterval(waitForAck);",
    "  process.stdout.write('a'.repeat(15) + '\\n');",
    "  process.stderr.write(utf8.subarray(1));",
    "  process.stderr.write('\\n-----BEGIN PRIVATE KEY-----\\nfictional-secret\\n-----END PRIVATE KEY-----\\n');",
    "}, 15);",
  ].join('\n');
  const chunks = [];
  const result = await captureProvider(process.execPath, ['-e', fixtureScript, ack], {
    timeoutMs: 10_000,
    onOutput(chunk) {
      chunks.push(chunk);
      if (chunk === 'early\n') fs.writeFileSync(ack, '');
    },
  });
  const transcript = chunks.join('');
  assert.equal(result.code, 0, 'child waits for live output acknowledgement before exiting');
  assert.match(transcript, /early\n/);
  assert.match(transcript, /тест\n/);
  assert.equal(transcript.match(/\[SECRET\]/g)?.length, 2);
  assert.doesNotMatch(transcript, /sk-|fictional-secret/);
});
