import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { resolveMonitorLanesFile } from './monitor-lanes-path.mjs';

test('resolveMonitorLanesFile defaults to app lanes.json', () => {
  const appDir = path.join(os.tmpdir(), 'vabes-lanes-path');
  assert.equal(resolveMonitorLanesFile(appDir, {}), path.join(appDir, 'lanes.json'));
  assert.equal(resolveMonitorLanesFile(appDir, { VABES_LANES_FILE: '' }), path.join(appDir, 'lanes.json'));
});

test('resolveMonitorLanesFile honors VABES_LANES_FILE', () => {
  const appDir = path.join(os.tmpdir(), 'vabes-lanes-path-2');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'vabes-lanes-'));
  const custom = path.join(dir, 'lanes-smoke.json');
  fs.writeFileSync(custom, '{"lanes":[],"projects":{}}');
  assert.equal(resolveMonitorLanesFile(appDir, { VABES_LANES_FILE: custom }), custom);
});