import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createDownRestartSettings } from './down-restart-settings.mjs';
import {
  buildDownRestartUi,
  lanesOnePerLoopFolder,
  readDownRestartState,
  runDownRestartTick,
  writeDownRestartState,
} from './monitor-down-restart.mjs';
import { DEFAULT_DOWN_RESTART_SETTINGS, planDownRestarts } from './down-restart-policy.mjs';

const baseLane = (n, over = {}) => ({
  n,
  dir: `/loops/${n}`,
  project: 'p',
  lane: 'k',
  key: 'p',
  power: 'down',
  hasStop: false,
  hasRestart: false,
  state: 'stopped',
  lastLogLine: 'waiting',
  lastLogAgeMs: 120_000,
  ...over,
});

test('lanesOnePerLoopFolder keeps one row per loop directory', () => {
  const lanes = [
    { n: 18, dir: 'D:\\a' },
    { n: 16, dir: 'D:\\a' },
    { n: 17, dir: 'D:\\b' },
  ];
  const picked = lanesOnePerLoopFolder(lanes);
  assert.deepEqual(picked.map((l) => l.n), [16, 17]);
});

test('tick launches up to perTick after delay', () => {
  const now = Date.parse('2026-11-27T12:00:00Z');
  const settings = { ...DEFAULT_DOWN_RESTART_SETTINGS, enabled: true, afterMinutes: 3, perTick: 3 };
  const launches = [];
  const guardEvents = [];
  const logs = [];
  const state = { downSince: { '16': now - 4 * 60_000, '17': now - 5 * 60_000, '18': now - 6 * 60_000 }, starts: {} };
  runDownRestartTick({
    lanes: [baseLane(16), baseLane(17), baseLane(18)].map((l, i) => ({ ...l, n: 16 + i, dir: `/x/${16 + i}` })),
    now,
    settings,
    state,
    ramFreeGB: 8,
    laneInput: (l) => ({
      n: l.n,
      power: 'down',
      hasStop: false,
      hasRestart: false,
      state: 'stopped',
      lastLogLine: 'heartbeat',
      lastLogAgeMs: 60_000,
    }),
    launch: (l) => { launches.push(l.n); return 'ok'; },
    slog: (m) => logs.push(m),
    appendOwnerLog: () => {},
    guardEvents,
    stampLocal: () => '12:00',
  });
  assert.deepEqual(launches, [18, 17, 16]);
});

test('STOP file and exiting log block launch', () => {
  const now = Date.now();
  const settings = { ...DEFAULT_DOWN_RESTART_SETTINGS, enabled: true, afterMinutes: 0 };
  const blocked = runDownRestartTick({
    lanes: [baseLane(16)],
    now,
    settings,
    state: { downSince: { 16: now - 60_000 }, starts: {} },
    ramFreeGB: 8,
    laneInput: (l) => ({
      n: l.n,
      power: 'down',
      hasStop: true,
      hasRestart: false,
      state: 'stopped',
      lastLogLine: 'x',
      lastLogAgeMs: 1000,
    }),
    launch: () => assert.fail('must not launch'),
    slog: () => {},
    appendOwnerLog: () => {},
    guardEvents: [],
    stampLocal: () => 't',
  });
  assert.deepEqual(blocked.state.starts['16'] || [], []);
});

test('empty STOP file (exists, no text) blocks launch', () => {
  const now = Date.now();
  const settings = { ...DEFAULT_DOWN_RESTART_SETTINGS, enabled: true, afterMinutes: 0 };
  runDownRestartTick({
    lanes: [baseLane(16)],
    now,
    settings,
    state: { downSince: { 16: now - 120_000 }, starts: {} },
    ramFreeGB: 8,
    laneInput: (l) => ({
      n: l.n,
      power: 'down',
      hasStop: true,
      hasRestart: false,
      state: 'stopped',
      lastLogLine: 'idle',
      lastLogAgeMs: 1000,
    }),
    launch: () => assert.fail('must not launch'),
    slog: () => {},
    appendOwnerLog: () => {},
    guardEvents: [],
    stampLocal: () => 't',
  });
});

test('exiting log blocks launch when past delay', () => {
  const now = Date.parse('2026-11-27T12:00:00Z');
  const plan = planDownRestarts({
    lanes: [baseLane(16, { lastLogLine: 'too many failures - exiting.' })],
    now,
    state: { downSince: { 16: now - 10 * 60_000 }, starts: {} },
    settings: { ...DEFAULT_DOWN_RESTART_SETTINGS, enabled: true, afterMinutes: 3 },
    ramFreeGB: 8,
  });
  assert.deepEqual(plan.start, []);
});

test('ended lane keeps no restart promise in UI', () => {
  const now = Date.parse('2026-11-27T12:05:00Z');
  const tDown = now - 5 * 60_000;
  const ui = buildDownRestartUi({
    enabled: true,
    settings: { ...DEFAULT_DOWN_RESTART_SETTINGS, enabled: true, afterMinutes: 3 },
    state: { downSince: { 16: tDown }, starts: {} },
    now,
    laneInputs: [{
      n: 16,
      power: 'down',
      hasStop: false,
      hasRestart: false,
      state: 'stopped',
      lastLogLine: 'loop finished',
      lastLogAgeMs: 60_000,
    }],
  });
  assert.equal(ui.byLane['16'], undefined);
});

test('switch off starts nothing', () => {
  const now = Date.now();
  const plan = planDownRestarts({
    lanes: [baseLane(16)],
    now,
    state: { downSince: { 16: now - 999_000 }, starts: {} },
    settings: { ...DEFAULT_DOWN_RESTART_SETTINGS, enabled: false, afterMinutes: 0 },
    ramFreeGB: 8,
  });
  assert.deepEqual(plan.start, []);
});

test('down-restart toggle persists and overrides default', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'dr1-'));
  const file = path.join(dir, 'down-restart.json');
  const settings = createDownRestartSettings({ file, fileDefaults: { enabled: false }, now: () => 1_000 });
  assert.equal(settings.publicStatus().enabled, false);
  const out = settings.configure({ enabled: true });
  assert.equal(out.ok, true);
  assert.equal(settings.publicStatus().enabled, true);
  assert.equal(settings.effectiveSettings().enabled, true);
});

test('state file round trip', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'dr1s-'));
  const file = path.join(dir, 'state.json');
  writeDownRestartState(file, { downSince: { '16': 1 }, starts: { '16': [2, 3] } });
  const back = readDownRestartState(file);
  assert.equal(back.downSince['16'], 1);
  assert.deepEqual(back.starts['16'], [2, 3]);
});