import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createMonitorStatusCache } from './monitor-status-cache.mjs';
import { createMonitorLoopLag } from './monitor-loop-lag.mjs';
import { MAIN_THREAD_SPAWN_ALLOWLIST, findDisallowedMainThreadSpawns } from './main-thread-spawn-allowlist.mjs';
import { createMcpHost } from './mcp-host.mjs';
import { VABES_MCP_SUBSCRIPTION_CLI_MARKER } from './mcp-subscription-cli-preset.mjs';
import {
  invalidateArchitectCliCache,
  probePlanningArchitectCli,
  probePlanningArchitectCliAsync,
  resolveArchitectCli,
  setPlanningArchitectCliSpawnForTests,
} from './planning-architect-cli.mjs';
import os from 'node:os';
import {
  setPlanningArchitectCliExecFileForTests,
} from './planning-architect-cli.mjs';

test('status cache returns the same object within TTL and honors ETag', () => {
  let calls = 0;
  const cache = createMonitorStatusCache({
    ttlMs: 1000,
    compute: () => ({ n: ++calls, now: Date.now() }),
  });
  const a = cache.get();
  const b = cache.get();
  assert.equal(a.body, b.body);
  assert.equal(a.etag, b.etag);
  assert.equal(calls, 1);
});

test('architect cli async cache uses one executable resolution per TTL', async () => {
  let resolves = 0;
  setPlanningArchitectCliExecFileForTests((file, args, options, cb) => {
    resolves++;
    cb(null, '1.0.0', '');
  });
  try {
    invalidateArchitectCliCache('cursor');
    const first = await resolveArchitectCli('cursor');
    assert.ok(first);
    const afterFirst = resolves;
    assert.equal(await resolveArchitectCli('cursor'), first);
    assert.equal(resolves, afterFirst);
    invalidateArchitectCliCache('cursor');
    await resolveArchitectCli('cursor');
    assert.ok(resolves > afterFirst);
    const asyncProbe = await probePlanningArchitectCliAsync('cursor');
    assert.equal(asyncProbe.ok, true);
  } finally {
    setPlanningArchitectCliExecFileForTests(null);
  }
});

test('mcp refresh with a slow probe does not block a 20 ms timer', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'vabes-mcp-slow-'));
  fs.writeFileSync(path.join(dir, 'mcp.local.json'), JSON.stringify([
    { id: 'codex', label: 'Codex', command: 'codex', args: [VABES_MCP_SUBSCRIPTION_CLI_MARKER, 'codex'], locality: 'external' },
  ]), 'utf8');
  const logs = [];
  let probeCalls = 0;
  const host = createMcpHost({
    configDir: dir,
    enabled: () => true,
    privacy: () => false,
    getSecret: () => undefined,
    commandExists: () => true,
    probeSubscriptionCli: () => new Promise((resolve) => {
      probeCalls++;
      setTimeout(() => resolve({ ok: true }), 500);
    }),
    log: (message) => logs.push(message),
  });
  try {
    const gaps = [];
    const tick = setInterval(() => gaps.push(performance.now()), 20);
    const refresh = host.refresh();
    await new Promise((resolve) => setTimeout(resolve, 600));
    clearInterval(tick);
    await refresh;
    for (let i = 1; i < gaps.length; i++) {
      assert.ok(gaps[i] - gaps[i - 1] < 120, `gap ${gaps[i] - gaps[i - 1]} ms`);
    }
    assert.ok(probeCalls >= 1);
    const missingLines = logs.filter((line) => line.includes('mcp subscription cli missing'));
    assert.ok(missingLines.length <= 1);
  } finally {
    host.stopAll();
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

function walkNonTestModules(dir, rel = 'app') {
  /** @type {string[]} */
  const out = [];
  for (const name of fs.readdirSync(dir)) {
    const full = path.join(dir, name);
    const relPath = `${rel}/${name}`.replace(/\\/g, '/');
    const st = fs.statSync(full);
    if (st.isDirectory()) {
      if (name === 'node_modules' || name === 'mascot') continue;
      out.push(...walkNonTestModules(full, relPath));
    } else if (name.endsWith('.mjs') && !name.endsWith('.test.mjs')) {
      out.push(relPath);
    }
  }
  return out;
}

test('main-thread spawn guard allowlist is explicit', () => {
  const appRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
  const violations = [];
  for (const relPath of walkNonTestModules(appRoot)) {
    const text = fs.readFileSync(path.join(appRoot, relPath.slice('app/'.length)), 'utf8');
    const hits = findDisallowedMainThreadSpawns(text, relPath);
    if (hits.length) violations.push({ relPath, hits });
  }
  assert.deepEqual(violations, [], `disallowed sync spawns: ${JSON.stringify(violations)}`);
  for (const key of MAIN_THREAD_SPAWN_ALLOWLIST.keys()) {
    assert.match(key, /^app\//);
  }
});

test('loop lag monitor exposes a snapshot', () => {
  const lag = createMonitorLoopLag({ log: () => {}, now: () => 1_700_000_000_000 });
  assert.ok(lag.snapshot());
  lag.dispose();
});