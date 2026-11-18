import test, { after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { setPlanningArchitectCliSpawnForTests } from './planning-architect-cli.mjs';
import { runArchitectWithFailover } from './vabes-connector-executor.mjs';
import { createArchitectProviderHealthStore } from './architect-provider-health.mjs';

after(() => setPlanningArchitectCliSpawnForTests(null));

function spawnByChannel(cmd, args, handlers) {
  const joined = `${cmd} ${(args || []).join(' ')}`.toLowerCase();
  if (joined.includes('codex')) return handlers.codex();
  if (joined.includes('claude')) return handlers.claude();
  return handlers.cursor();
}

function makeStore() {
  let now = 1_700_000_000_000;
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'vabes-failover-'));
  const store = createArchitectProviderHealthStore({
    owlDir: dir,
    now: () => now,
    probe: (channel) => ({ ok: true, executable: `${channel}.exe` }),
  });
  const advance = (ms) => { now += ms; };
  const nowFn = () => now;
  return { store, advance, now: nowFn };
}

beforeEach(() => setPlanningArchitectCliSpawnForTests(null));

test('failover does not run install probes before attempts', async () => {
  let probeCalls = 0;
  setPlanningArchitectCliSpawnForTests((cmd, args) => spawnByChannel(cmd, args, {
    codex: () => ({ status: 0, stdout: 'ok', stderr: '' }),
    claude: () => ({ status: 0, stdout: 'ok', stderr: '' }),
    cursor: () => ({ status: 0, stdout: 'ok', stderr: '' }),
  }));
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'vabes-failover-'));
  const store = createArchitectProviderHealthStore({
    owlDir: dir,
    probe: () => {
      probeCalls += 1;
      return { ok: true, executable: 'x.exe' };
    },
  });
  const out = await runArchitectWithFailover(
    {
      channel: 'claude',
      requestedProvider: 'auto',
      failover: true,
      failoverOrder: ['claude', 'cursor', 'codex'],
      text: 'ping',
      lang: 'ru',
      licenseActive: true,
      reasoning: { enabled: { claude: true, codex: true, cursor: true } },
      mcp: { enabled: true, primaryConnector: false },
    },
    { healthStore: store },
  );
  assert.equal(out.ok, true);
  assert.equal(probeCalls, 0);
});

test('Codex limit → Claude answers; Codex skipped until reset', async () => {
  setPlanningArchitectCliSpawnForTests((cmd, args) => spawnByChannel(cmd, args, {
    codex: () => ({
      status: 1,
      stdout: '',
      stderr: "You've hit your usage limit. Try again at Nov 17th, 2026 6:15 AM.",
    }),
    claude: () => ({ status: 0, stdout: 'claude-ok', stderr: '' }),
    cursor: () => ({ status: 1, stdout: '', stderr: 'not logged in' }),
  }));
  const { store, advance, now } = makeStore();
  const out = await runArchitectWithFailover(
    {
      channel: 'codex',
      requestedProvider: 'codex',
      failover: true,
      failoverOrder: ['claude', 'cursor', 'codex'],
      text: 'ping',
      lang: 'ru',
      licenseActive: true,
      reasoning: { enabled: { claude: true, codex: true, cursor: true } },
      mcp: { enabled: true, primaryConnector: false },
    },
    { healthStore: store, now },
  );
  assert.equal(out.ok, true);
  assert.equal(out.answeredBy, 'claude');
  assert.equal(out.failoverFrom, 'codex');
  assert.match(out.failoverWarning || '', /Codex/i);

  const out2 = await runArchitectWithFailover(
    {
      channel: 'codex',
      requestedProvider: 'codex',
      failover: true,
      failoverOrder: ['claude', 'cursor', 'codex'],
      text: 'ping2',
      lang: 'ru',
      licenseActive: true,
      reasoning: { enabled: { claude: true, codex: true, cursor: true } },
      mcp: { enabled: true, primaryConnector: false },
    },
    { healthStore: store, now },
  );
  assert.equal(out2.ok, true);
  assert.ok(out2.attempts.every((a) => a.provider !== 'codex' || a.class === 'blocked'));

  advance(30 * 24 * 60 * 60 * 1000);
  const out3 = await runArchitectWithFailover(
    {
      channel: 'codex',
      requestedProvider: 'codex',
      failover: true,
      failoverOrder: ['claude', 'cursor', 'codex'],
      text: 'ping3',
      lang: 'ru',
      licenseActive: true,
      reasoning: { enabled: { claude: true, codex: true, cursor: true } },
      mcp: { enabled: true, primaryConnector: false },
    },
    { healthStore: store, now },
  );
  assert.equal(out3.ok, true);
  assert.ok(out3.attempts.some((a) => a.provider === 'codex' && a.class !== 'blocked'));
});

test('all three fail → message lists causes', async () => {
  setPlanningArchitectCliSpawnForTests(() => ({
    status: 1,
    stdout: '',
    stderr: 'not logged in',
  }));
  const { store } = makeStore();
  const out = await runArchitectWithFailover(
    {
      channel: 'claude',
      requestedProvider: 'auto',
      failover: true,
      failoverOrder: ['claude', 'cursor', 'codex'],
      text: 'ping',
      lang: 'ru',
      licenseActive: true,
      reasoning: { enabled: { claude: true, codex: true, cursor: true } },
      mcp: { enabled: true, primaryConnector: false },
    },
    { healthStore: store },
  );
  assert.equal(out.ok, false);
  assert.equal(out.attempts.length, 3);
  assert.match(out.message, /Claude/i);
  assert.match(out.message, /Codex/i);
  assert.match(out.message, /Cursor/i);
});

test('explicit cursor success calls only cursor', async () => {
  setPlanningArchitectCliSpawnForTests((cmd, args) => spawnByChannel(cmd, args, {
    codex: () => ({ status: 1, stdout: '', stderr: 'limit' }),
    claude: () => ({ status: 1, stdout: '', stderr: 'limit' }),
    cursor: () => ({ status: 0, stdout: 'cursor-ok', stderr: '' }),
  }));
  const { store } = makeStore();
  const out = await runArchitectWithFailover(
    {
      channel: 'cursor',
      requestedProvider: 'cursor',
      failover: true,
      failoverOrder: ['claude', 'cursor', 'codex'],
      text: 'ping',
      lang: 'ru',
      licenseActive: true,
      reasoning: { enabled: { cursor: true } },
      mcp: { enabled: true, primaryConnector: false },
    },
    { healthStore: store },
  );
  assert.equal(out.ok, true);
  assert.equal(out.attempts.length, 1);
  assert.equal(out.attempts[0].provider, 'cursor');
});

test('architectModelForProvider keeps model on the requested engine only', async () => {
  const { architectModelForProvider } = await import('./vabes-connector-executor.mjs');
  const base = { channel: 'claude', requestedProvider: 'claude', architectModel: 'opus' };
  assert.equal(architectModelForProvider(base, 'claude'), 'opus');
  assert.equal(architectModelForProvider(base, 'codex'), undefined);
  assert.equal(architectModelForProvider({ ...base, requestedProvider: 'auto' }, 'claude'), undefined);
});

test('explicit model is not forwarded to reserve engines after limit', async () => {
  /** @type {Array<string[]>} */
  const execArgSets = [];
  setPlanningArchitectCliSpawnForTests((cmd, args) => {
    const argv = (args || []).map(String);
    if (!argv.includes('--version')) execArgSets.push(argv);
    return spawnByChannel(cmd, args, {
      claude: () => ({
        status: 1,
        stdout: '',
        stderr: "You've hit your usage limit. Try again at Nov 17th, 2026 6:15 AM.",
      }),
      codex: () => ({ status: 0, stdout: 'codex-ok', stderr: '' }),
      cursor: () => ({ status: 1, stdout: '', stderr: 'not logged in' }),
    });
  });
  const { store } = makeStore();
  const out = await runArchitectWithFailover(
    {
      channel: 'claude',
      requestedProvider: 'claude',
      failover: true,
      failoverOrder: ['claude', 'codex', 'cursor'],
      architectModel: 'opus',
      text: 'ping',
      lang: 'ru',
      licenseActive: true,
      reasoning: { enabled: { claude: true, codex: true, cursor: true } },
      mcp: { enabled: true, primaryConnector: false },
    },
    { healthStore: store },
  );
  assert.equal(out.ok, true);
  assert.equal(out.answeredBy, 'codex');
  const codexExec = execArgSets.find((a) => a.includes('exec') && a.includes('--skip-git-repo-check'));
  assert.ok(codexExec && !codexExec.includes('opus'), 'codex must not inherit claude model');
});

test('failover disabled → single attempt', async () => {
  setPlanningArchitectCliSpawnForTests((cmd, args) => spawnByChannel(cmd, args, {
    codex: () => ({ status: 1, stdout: '', stderr: 'not logged in' }),
    claude: () => ({ status: 0, stdout: 'no', stderr: '' }),
    cursor: () => ({ status: 0, stdout: 'no', stderr: '' }),
  }));
  const { store } = makeStore();
  const out = await runArchitectWithFailover(
    {
      channel: 'codex',
      requestedProvider: 'codex',
      failover: false,
      text: 'ping',
      lang: 'ru',
      licenseActive: true,
      reasoning: { enabled: { codex: true, claude: true } },
      mcp: { enabled: true, primaryConnector: false },
    },
    { healthStore: store },
  );
  assert.equal(out.ok, false);
  assert.equal(out.attempts.length, 1);
  assert.equal(out.attempts[0].provider, 'codex');
});