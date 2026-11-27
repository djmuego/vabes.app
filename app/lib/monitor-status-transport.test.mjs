import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  STATUS_SECTION_NAMES,
  createSectionedStatus,
  parseStatusSectionQuery,
  pickStatusSections,
  fullStatusTopLevelKeys,
  sectionVersionDelta,
} from './monitor-status-sections.mjs';
import { createStatusVersionStream } from './monitor-status-stream.mjs';
import {
  viewsForSections,
  mergePartialStatus,
  planStatusRenders,
  shouldRepaintView,
} from './monitor-status-transport-page.mjs';
import { createMonitorStatusCache } from './monitor-status-cache.mjs';
import { createAsyncLogsSnapshot } from './monitor-status-async-logs.mjs';
import { createIncrementalSectionedStatus } from './monitor-status-build.mjs';

const FIXTURE_BODY = {
  version: '1',
  started: 1,
  clientBuild: 'abc',
  node: '24',
  now: 100,
  projects: [{ key: 'a' }],
  lanes: [{ n: 1 }],
  summary: { working: 1 },
  feed: [],
  decisions: [],
  tokens: {},
  diagnostics: { loopLag: { maxMs: 1 } },
};

test('section versions bump only when slice content changes', () => {
  const sectioned = createSectionedStatus({
    compute: () => ({ ...FIXTURE_BODY }),
  });
  const a = sectioned.refresh();
  const b = sectioned.refresh();
  assert.deepEqual(a.body.versions, b.body.versions);
});

test('loopLag sample timestamps do not bump diagnostics version', () => {
  let loopAt = '2026-01-01T00:00:00.000Z';
  let maxMs = 1;
  const sectioned = createSectionedStatus({
    compute: () => ({
      ...FIXTURE_BODY,
      diagnostics: { loopLag: { maxMs, p99Ms: 1, at: loopAt } },
      machine: { ramFreeGB: 8.1, ramTotalGB: 32 },
    }),
  });
  const a = sectioned.refresh();
  loopAt = '2026-01-01T00:10:00.000Z';
  maxMs = 1;
  const b = sectioned.refresh();
  assert.equal(b.body.versions.diagnostics, a.body.versions.diagnostics);
});

test('volatile machine cpu and procs.at do not bump diagnostics version', () => {
  let cpu = 10;
  let procsAt = 1000;
  const sectioned = createSectionedStatus({
    compute: () => ({
      ...FIXTURE_BODY,
      diagnostics: { loopLag: { maxMs: 0, p99Ms: 0, at: 't' } },
      machine: { ramFreeGB: 8.2, ramTotalGB: 32, cpu, procs: { at: procsAt, list: [], loops: [] } },
    }),
  });
  const a = sectioned.refresh();
  cpu = 55;
  procsAt = 999_000;
  const b = sectioned.refresh();
  assert.equal(b.body.versions.diagnostics, a.body.versions.diagnostics);
});

test('advancing now and machine samples do not bump diagnostics alone', () => {
  let t = 100;
  let ram = 8.2;
  const sectioned = createSectionedStatus({
    compute: () => ({
      ...FIXTURE_BODY,
      now: t++,
      machine: { ramFreeGB: ram, ramTotalGB: 32 },
      started: 1,
    }),
  });
  const a = sectioned.refresh();
  ram = 8.4;
  const b = sectioned.refresh();
  assert.equal(b.body.versions.diagnostics, a.body.versions.diagnostics);
  assert.ok(b.body.now > a.body.now);
});

test('section versions bump only when slice content changes (touch one section)', () => {
  let lanes = [{ n: 1 }];
  const sectioned = createSectionedStatus({
    compute: () => ({ ...FIXTURE_BODY, lanes, decisions: [] }),
  });
  const first = sectioned.refresh();
  lanes = [{ n: 1 }];
  const second = sectioned.refresh();
  assert.equal(second.body.versions.lanes, first.body.versions.lanes);
  lanes = [{ n: 2 }];
  const third = sectioned.refresh();
  assert.ok(third.body.versions.lanes > second.body.versions.lanes);
  assert.equal(third.body.versions.ownerQuestions, second.body.versions.ownerQuestions);
});

test('?sections= returns only requested slices plus versions', () => {
  const full = { ...FIXTURE_BODY, versions: Object.fromEntries(STATUS_SECTION_NAMES.map((n) => [n, 1])) };
  const partial = pickStatusSections(full, new Set(['projects', 'lanes']));
  assert.deepEqual(Object.keys(partial).sort(), ['clientBuild', 'feed', 'lanes', 'node', 'now', 'projects', 'started', 'summary', 'version', 'versions']);
  assert.equal(partial.tokens, undefined);
  assert.ok(partial.versions);
});

test('parseStatusSectionQuery ignores unknown names', () => {
  const q = parseStatusSectionQuery('projects,bogus,lanes');
  assert.deepEqual([...q].sort(), ['lanes', 'projects']);
});

/** Pinned from GET /api/status on base 1e7ab83 (AUD-15 FIX 1). */
const LEGACY_STATUS_TOP_LEVEL_KEYS = [
  'apps', 'attention', 'attentionPolicy', 'blockedToday', 'bottlenecks', 'caps', 'clientBuild',
  'connectorStatus', 'decisions', 'diagnostics', 'disk', 'feed', 'guard', 'lanes', 'logs', 'machine', 'mcp',
  'node', 'now', 'owl', 'power', 'projectRegistry', 'projects', 'releasesToday', 'restartPending',
  'runtime', 'started', 'summary', 'systemEvents', 'telegram', 'tokens', 'version',
].sort();

const MONITOR_SLICE_LEGACY_KEYS = {
  projects: ['projects', 'projectRegistry'],
  lanes: ['lanes', 'power', 'caps', 'guard'],
  events: [
    'feed', 'releasesToday', 'blockedToday', 'systemEvents', 'bottlenecks', 'attention', 'apps', 'summary',
  ],
  connectors: ['mcp', 'owl', 'telegram', 'connectorStatus'],
  diagnostics: ['machine', 'logs', 'runtime', 'diagnostics', 'restartPending'],
  disk: ['disk'],
  ownerQuestions: ['decisions'],
  tokensSummary: ['tokens', 'attentionPolicy'],
};

const MONITOR_SLICE_ORDER = [
  'projects', 'lanes', 'events', 'connectors', 'diagnostics', 'disk', 'ownerQuestions', 'tokensSummary',
];

function readMonitorSource() {
  const monitorPath = path.join(path.dirname(import.meta.dirname), 'monitor.mjs');
  return fs.readFileSync(monitorPath, 'utf8');
}

function monitorSliceBlock(src, slice, nextSlice) {
  const start = src.indexOf(`    ${slice}: {`);
  assert.ok(start >= 0, `missing slice ${slice}`);
  let end;
  if (nextSlice) {
    end = src.indexOf(`    ${nextSlice}: {`, start);
  } else {
    end = src.indexOf('\n});\n\nconst STATUS_STREAM', start);
    if (end < 0) end = src.length;
  }
  assert.ok(end > start, `missing slice boundary after ${slice}`);
  return src.slice(start, end);
}

function monitorSliceBuildReturn(src, slice, nextSlice) {
  const block = monitorSliceBlock(src, slice, nextSlice);
  const buildStart = block.indexOf('build(');
  assert.ok(buildStart >= 0, `${slice} build missing`);
  const afterBuild = block.slice(buildStart);
  const retStart = afterBuild.lastIndexOf('return {');
  assert.ok(retStart >= 0, `${slice} return missing`);
  const retEnd = afterBuild.indexOf('};', retStart);
  return afterBuild.slice(retStart, retEnd);
}

test('monitor.mjs lanes-related slices wire laneSectionSignature not laneInputsSignature', () => {
  const src = readMonitorSource();
  for (const slice of ['lanes', 'events', 'tokensSummary']) {
    const next = MONITOR_SLICE_ORDER[MONITOR_SLICE_ORDER.indexOf(slice) + 1];
    const block = monitorSliceBlock(src, slice, next);
    assert.match(block, /signature:\s*\(now\)\s*=>\s*[^;]*laneSectionSignature\(now\)/);
    assert.doesNotMatch(block, /signature:\s*\(now\)\s*=>\s*laneInputsSignature\(\)/);
    assert.doesNotMatch(block, /signature:\s*\(\)\s*=>\s*laneInputsSignature\(\)/);
  }
});

test('monitor.mjs slice builds expose legacy status keys from rc-aud-4 base', () => {
  const src = readMonitorSource();
  const fromSlices = [];
  for (let i = 0; i < MONITOR_SLICE_ORDER.length; i += 1) {
    const slice = MONITOR_SLICE_ORDER[i];
    const next = MONITOR_SLICE_ORDER[i + 1];
    const block = monitorSliceBlock(src, slice, next);
    const ret = monitorSliceBuildReturn(src, slice, next);
    for (const key of MONITOR_SLICE_LEGACY_KEYS[slice]) {
      if (slice === 'diagnostics' && key === 'restartPending') {
        assert.match(block, /\.\.\.gateView/);
        const gatePath = path.join(path.dirname(import.meta.dirname), 'lib', 'monitor-restart-gate.mjs');
        assert.match(fs.readFileSync(gatePath, 'utf8'), /\brestartPending\b/);
      } else {
        assert.match(ret, new RegExp(`\\b${key}\\b`), `${slice} build must surface ${key}`);
      }
      fromSlices.push(key);
    }
  }
  const coreKeys = ['version', 'started', 'clientBuild', 'node', 'now'];
  const merged = [...coreKeys, ...fromSlices].sort();
  assert.deepEqual(merged, LEGACY_STATUS_TOP_LEVEL_KEYS);
});

test('status stream coalesces with trailing edge delivery', async () => {
  const stream = createStatusVersionStream({ heartbeatMs: 0, minIntervalMs: 500 });
  const chunks = [];
  const res = {
    write(c) {
      chunks.push(c);
    },
    on() {},
  };
  stream.subscribe(res);
  stream.notify({ lanes: 1 });
  stream.notify({ lanes: 2 });
  assert.equal(chunks.length, 1);
  await new Promise((r) => setTimeout(r, 520));
  assert.equal(chunks.length, 2);
  assert.ok(String(chunks[1]).includes('"lanes":2'));
});

test('viewsForSections skips unaffected views', () => {
  const views = viewsForSections(['tokensSummary']);
  assert.ok(views.has('tokens'));
  assert.equal(views.has('neck'), false);
});

test('planStatusRenders skips views hidden on the current page', () => {
  const plan = planStatusRenders(['tokensSummary'], 'overview');
  assert.equal(plan.has('tokens'), false);
  assert.equal(plan.has('neck'), false);
  const tokensPage = planStatusRenders(['tokensSummary'], 'tokens');
  assert.ok(tokensPage.has('tokens'));
});

test('shouldRepaintView acts as partial-render spy gate', () => {
  const spy = { neck: 0, tokens: 0 };
  const changed = ['tokensSummary'];
  const sec = 'overview';
  if (shouldRepaintView('neck', changed, sec)) spy.neck++;
  if (shouldRepaintView('tokens', changed, sec)) spy.tokens++;
  assert.deepEqual(spy, { neck: 0, tokens: 0 });
  if (shouldRepaintView('tokens', changed, 'tokens')) spy.tokens++;
  assert.equal(spy.tokens, 1);
});

test('status stream heartbeat and closeAll', async () => {
  const stream = createStatusVersionStream({ heartbeatMs: 20, minIntervalMs: 0 });
  const chunks = [];
  const res = { write: (c) => chunks.push(c), on() {} };
  stream.subscribe(res);
  await new Promise((r) => setTimeout(r, 35));
  assert.ok(chunks.some((c) => String(c).includes('heartbeat')));
  stream.closeAll();
  assert.equal(stream.clientCount(), 0);
});

test('mergePartialStatus preserves prior sections', () => {
  const merged = mergePartialStatus({ lanes: [1], summary: { working: 0 } }, { summary: { working: 2 }, versions: { lanes: 2 } });
  assert.deepEqual(merged.lanes, [1]);
  assert.equal(merged.summary.working, 2);
});

test('fixture file touch changes only matching section version', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'aud15-status-'));
  const file = path.join(dir, 'status.json');
  fs.writeFileSync(file, JSON.stringify({ waiting: [] }), 'utf8');
  let content = JSON.parse(fs.readFileSync(file, 'utf8'));
  const sectioned = createSectionedStatus({
    compute: () => ({
      ...FIXTURE_BODY,
      decisions: content.waiting || [],
    }),
  });
  const before = sectioned.refresh();
  content.waiting.push({ id: 'q1' });
  fs.writeFileSync(file, JSON.stringify(content), 'utf8');
  content = JSON.parse(fs.readFileSync(file, 'utf8'));
  const after = sectioned.refresh();
  const changed = sectionVersionDelta(before.body.versions, after.body.versions);
  assert.deepEqual(changed, ['ownerQuestions']);
  fs.rmSync(dir, { recursive: true, force: true });
});

test('incremental status builder reuses unchanged section caches', () => {
  let laneBuilds = 0;
  let projectBuilds = 0;
  const sectioned = createIncrementalSectionedStatus({
    core: () => ({ version: '1', started: 1, now: Date.now() }),
    slices: {
      projects: {
        signature: () => 'p1',
        build: () => {
          projectBuilds += 1;
          return { projects: [{ key: 'a' }] };
        },
      },
      lanes: {
        signature: () => 'l1',
        build: () => {
          laneBuilds += 1;
          return { lanes: [{ n: 1 }], summary: { working: 0 } };
        },
      },
      events: {
        signature: () => 'l1',
        build(_now, ctx) {
          const lanes = ctx.sectionSlice('lanes')?.lanes;
          return { feed: lanes ? [...lanes] : [] };
        },
      },
      connectors: { signature: (now) => String(Math.floor(now / 60_000)), build: () => ({ mcp: {} }) },
      diagnostics: { signature: (now) => String(Math.floor(now / 60_000)), build: () => ({ diagnostics: { loopLag: { maxMs: 0 } }, machine: { ramFreeGB: 8 } }) },
      ownerQuestions: { signature: () => 'p1', build: () => ({ decisions: [] }) },
      tokensSummary: { signature: () => 'l1', build: () => ({ tokens: {} }) },
    },
  });
  sectioned.refresh();
  sectioned.refresh();
  assert.equal(laneBuilds, 1);
  assert.equal(projectBuilds, 1);
});

test('async logs snapshot serves cached value during refresh', async () => {
  let n = 0;
  const slot = createAsyncLogsSnapshot({
    read: () => ({ sync: { at: String(++n) } }),
    intervalMs: 60_000,
  });
  assert.equal(slot.get().sync.at, '1');
  await new Promise((r) => setImmediate(r));
  assert.equal(slot.get().sync.at, '2');
});

test('cache integration exposes versions on computed body', () => {
  let n = 0;
  const sectioned = createSectionedStatus({
    compute: () => ({ ...FIXTURE_BODY, now: ++n }),
  });
  const cache = createMonitorStatusCache({
    ttlMs: 10_000,
    compute: () => sectioned.refresh().body,
  });
  const first = cache.get().body;
  assert.ok(first.versions);
  const second = cache.get().body;
  assert.equal(second.versions.diagnostics, first.versions.diagnostics);
});

test('cache refresh notifies stream subscribers without an HTTP poll', () => {
  let laneN = 1;
  const sectioned = createSectionedStatus({
    compute: () => ({ ...FIXTURE_BODY, lanes: [{ n: laneN }], now: Date.now() }),
  });
  const stream = createStatusVersionStream({ heartbeatMs: 0, minIntervalMs: 0 });
  const chunks = [];
  stream.subscribe({ write: (c) => chunks.push(c), on() {} });
  let lastStreamVersions = '';
  const cache = createMonitorStatusCache({
    ttlMs: 0,
    compute() {
      const { body } = sectioned.refresh();
      const payload = JSON.stringify(body.versions || {});
      if (payload !== lastStreamVersions) {
        lastStreamVersions = payload;
        stream.notify(body.versions || {});
      }
      return body;
    },
  });
  cache.get();
  chunks.length = 0;
  laneN = 2;
  cache.get();
  assert.ok(chunks.some((c) => String(c).includes('"lanes"')));
});