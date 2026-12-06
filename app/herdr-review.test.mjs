// Independent HERDR-1 review. Extract pure functions; never start the monitor or open a socket.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

const monitor = fs.readFileSync(new URL('./monitor.mjs', import.meta.url), 'utf8');
const html = fs.readFileSync(new URL('./index.html', import.meta.url), 'utf8');
const adapterSource = fs.readFileSync(new URL('./lib/herdr-adapter.mjs', import.meta.url), 'utf8');
const mutation = process.argv.includes('--mutant-remove-threshold');
const threshold = ' || now - hz.since < blockedMin * 60000';
assert.equal(adapterSource.split(threshold).length, 2, 'mutation has exactly one target');
const adapter = await import(mutation
  ? 'data:text/javascript;base64,' + Buffer.from(adapterSource.replace(threshold, '')).toString('base64')
  : './lib/herdr-adapter.mjs');
const { herdrForLane, herdrLaneAlert, herdrStatus, herdrBottlenecks } = adapter;
const now = Date.parse('2026-12-07T00:12:00+08:00');
const laneSource = monitor.slice(monitor.indexOf('function laneStatus('), monitor.indexOf('// ---------- защита от дурака'));
const wiring = monitor.match(/^const herdrAlert = .*;$/m)?.[0];
assert.ok(wiring);

function laneStatus({ state = 'working', ageMin = 0, thresholdMin = 10, mapped = true, oldLog = false, alive = true, stop = null, open = null } = {}) {
  const hz = { state, since: now - ageMin * 60000, pane: 'test:p1', agent: 'codex' };
  const snap = { state: 'connected', since: now, agents: [hz] };
  const context = vm.createContext({
    path, GUARD: { herdrBlockedMin: thresholdMin }, herdrLaneAlert,
    laneHerdr: l => herdrForLane(l, snap),
    readJson: () => ({}), readText: file => file.endsWith('loop.pid') ? '1234' : stop,
    alive: () => alive, latestIterLog: () => null, tail: () => ({ lines: [], mtime: 0 }),
    resolveMonitorProviderLimit: () => null, providerLimitLabel: () => '',
    guardCheck: () => ({ dup: 1, burst: null }), pendingRestart: new Map(),
    currentTask: () => null, decorate: (_, row) => row, WAIT: {}, isHop: () => false,
  });
  vm.runInContext(wiring + '\n' + laneSource + '\nglobalThis.readLane=laneStatus;', context);
  return JSON.parse(JSON.stringify(context.readLane(
    { n: 1, key: 'fixture', letter: 'C', lane: 'review', dir: 'fake', ...(mapped ? { herdr: { pane: 'test:p1' } } : {}) },
    now, { lines: [{ t: now, s: 'idle - sleeping' }], iters: [], open, mtime: now - (oldLog ? 80 : 1) * 60000 },
  )));
}

test('monitor wiring honors guard.herdrBlockedMin before and at the threshold', () => {
  for (const limit of [2, 10, 20]) {
    assert.equal(laneStatus({ state: 'blocked', ageMin: limit - 0.01, thresholdMin: limit }).alerts.length, 0);
    const at = laneStatus({ state: 'blocked', ageMin: limit, thresholdMin: limit }).alerts;
    assert.equal(at.length, 1);
    assert.equal(at[0].kind, 'herdr-blocked');
    assert.equal(at[0].level, 'orange');
    assert.equal(at[0].action, null);
  }
});

test('working suppresses only log-silence stuck; timeout and HOLD remain intact', () => {
  assert.equal(laneStatus({ oldLog: true }).state, 'idle');
  assert.equal(laneStatus({ oldLog: true }).alerts.length, 0);
  assert.equal(laneStatus({ oldLog: true, state: 'idle' }).state, 'stuck');
  assert.equal(laneStatus({ oldLog: true, mapped: false }).state, 'stuck');
  assert.equal(laneStatus({ open: { start: now - 70 * 60000 } }).state, 'stuck');
  assert.equal(laneStatus({ alive: false, stop: 'HOLD' }).state, 'hold');
});

test('lane Herdr field is additive and legacy fields match for a fresh idle lane', () => {
  const plain = laneStatus({ mapped: false });
  const mapped = laneStatus();
  assert.equal(plain.herdr, null);
  assert.equal(mapped.herdr.source, 'herdr');
  assert.equal(mapped.herdr.state, 'working');
  delete plain.herdr; delete mapped.herdr;
  assert.deepEqual(mapped, plain);
});

test('one stable blocked alert persists and clears on state change', () => {
  const hz = { state: 'blocked', since: now, pane: 'test:p1' };
  assert.deepEqual(herdrLaneAlert(hz, now + 11 * 60000), herdrLaneAlert(hz, now + 40 * 60000));
  for (const state of ['working', 'idle', 'done', 'unknown', 'unavailable']) {
    assert.equal(herdrLaneAlert({ ...hz, state }, now + 40 * 60000), null);
  }
});

test('top-level status wiring returns additive Herdr view without transport access', () => {
  const start = monitor.indexOf('  const hs = herdr.snapshot(),');
  const end = monitor.indexOf('\n  const sum =', start);
  assert.ok(start > 0 && end > start);
  const context = vm.createContext({
    herdr: { snapshot: () => ({ state: 'unavailable', since: now, error: 'io', agents: [], everConnected: true }) },
    cfg: { lanes: [{ n: 1, herdr: { pane: 'test:p1' } }] },
    neck: [], herdrStatus, herdrBottlenecks,
  });
  vm.runInContext(monitor.slice(start, end) + '\nglobalThis.view=herdrView;', context);
  assert.equal(context.view.state, 'unavailable');
  assert.equal(context.neck.length, 1);
  assert.match(context.neck[0].text, /Нет связи с Herdr/);
  assert.match(monitor, /tokens: TOKS, herdr: herdrView/);
});

test('laneRow renders RU/EN Herdr chip, escapes pane content and omits unmapped chip', () => {
  const start = html.indexOf('const HZ=');
  const end = html.indexOf('function projectHeader(', start);
  const esc = value => String(value).replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch]);
  const context = vm.createContext({ LANG: 'ru', esc, ST: { idle: 'idle' } });
  vm.runInContext(html.slice(start, end), context);
  const lane = { n: 1, state: 'idle', lane: 'fixture', note: '', capUsed: 0, herdr: { state: 'blocked', pane: '"><img src=x>' } };
  assert.match(context.laneRow(lane), /ждёт ответа/);
  assert.doesNotMatch(context.laneRow(lane), /<img/);
  context.LANG = 'en';
  assert.match(context.laneRow(lane), /needs input/);
  assert.doesNotMatch(context.laneRow({ ...lane, herdr: null }), /hz-/);
});
