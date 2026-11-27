import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  assertDarwin,
  buildMonitorSmokeEnv,
  buildZeroLaneFixture,
  launchMonitorForeground,
  prepareSmokeLayout,
  validateSmokePort,
} from './vabes-mac-bootstrap.mjs';

test('validateSmokePort rejects invalid values', () => {
  assert.throws(() => validateSmokePort(0), /invalid smoke port/);
  assert.throws(() => validateSmokePort('7090.1'), /invalid smoke port/);
  assert.equal(validateSmokePort('17090'), 17090);
});

test('buildZeroLaneFixture is zero lanes and projects', () => {
  const fixture = buildZeroLaneFixture(17091);
  assert.deepEqual(fixture.lanes, []);
  assert.deepEqual(fixture.projects, {});
  assert.equal(fixture.port, 17091);
});

test('prepareSmokeLayout writes fixture paths under scratch', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'vabes-mac-smoke-'));
  const layout = prepareSmokeLayout(dir, 17092);
  assert.equal(fs.existsSync(layout.lanesFile), true);
  const parsed = JSON.parse(fs.readFileSync(layout.lanesFile, 'utf8'));
  assert.deepEqual(parsed.lanes, []);
  assert.equal(parsed.pult, layout.fixture.pult);
  assert.equal(parsed.telegramDir, layout.fixture.telegramDir);
});

test('buildMonitorSmokeEnv points monitor at the scratch fixture', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'vabes-mac-env-'));
  const layout = prepareSmokeLayout(dir, 17093);
  const env = buildMonitorSmokeEnv(layout);
  assert.equal(env.VABES_LANES_FILE, layout.lanesFile);
  assert.equal(env.LOOPS_MONITOR_PORT, '17093');
  assert.equal(env.VABES_PROJECTS_FILE, layout.projectsFile);
  assert.equal(env.VABES_OWL_DIR, layout.owlDir);
});

test('assertDarwin rejects non-mac launch', () => {
  assert.throws(() => assertDarwin('win32'), /macOS/);
  assert.doesNotThrow(() => assertDarwin('darwin'));
});

test('launchMonitorForeground rejects win32 before spawn', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'vabes-mac-win32-'));
  const layout = prepareSmokeLayout(dir, 17096);
  await assert.rejects(
    launchMonitorForeground({
      layout,
      platform: 'win32',
      probe: async () => null,
      spawnImpl: () => { throw new Error('should not spawn'); },
    }),
    /macOS/,
  );
});

test('launchMonitorForeground refuses a busy healthy port', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'vabes-mac-busy-'));
  const layout = prepareSmokeLayout(dir, 17094);
  await assert.rejects(
    launchMonitorForeground({
      layout,
      platform: 'darwin',
      probe: async () => ({ version: '7.3.2', started: 1, projects: [], lanes: [] }),
      spawnImpl: () => { throw new Error('should not spawn'); },
    }),
    /already serves/,
  );
});

test('launchMonitorForeground spawns monitor on darwin when port is free', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'vabes-mac-spawn-'));
  const layout = prepareSmokeLayout(dir, 17095);
  let spawned = false;
  const fakeChild = { killed: false, kill() { this.killed = true; }, on() {} };
  await launchMonitorForeground({
    layout,
    platform: 'darwin',
    probe: async () => null,
    spawnImpl: (cmd, args, opts) => {
      spawned = true;
      assert.equal(cmd, process.execPath);
      assert.equal(opts.env.VABES_LANES_FILE, layout.lanesFile);
      assert.equal(opts.stdio, 'inherit');
      return fakeChild;
    },
  });
  assert.equal(spawned, true);
});