import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { readRuntimeToolDirsFromLanes, resolveMonitorLanesFile } from './monitor-lanes-path.mjs';

test('resolveMonitorLanesFile defaults to app lanes.json', () => {
  const appDir = path.join(os.tmpdir(), 'vabes-lanes-path');
  assert.equal(resolveMonitorLanesFile(appDir, {}), path.join(appDir, 'lanes.json'));
  assert.equal(resolveMonitorLanesFile(appDir, { VABES_LANES_FILE: '' }), path.join(appDir, 'lanes.json'));
});

test('resolveMonitorLanesFile prefers owlDir lanes.json', () => {
  const appDir = fs.mkdtempSync(path.join(os.tmpdir(), 'vabes-lanes-owl-'));
  const owlDir = fs.mkdtempSync(path.join(os.tmpdir(), 'vabes-owl-'));
  const lanes = path.join(owlDir, 'lanes.json');
  fs.writeFileSync(lanes, '{"lanes":[]}');
  assert.equal(resolveMonitorLanesFile(appDir, {}, { owlDir, exists: () => true }), lanes);
});

test('resolveMonitorLanesFile honors VABES_LANES_FILE', () => {
  const appDir = path.join(os.tmpdir(), 'vabes-lanes-path-2');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'vabes-lanes-'));
  const custom = path.join(dir, 'lanes-smoke.json');
  fs.writeFileSync(custom, '{"lanes":[],"projects":{}}');
  assert.equal(resolveMonitorLanesFile(appDir, { VABES_LANES_FILE: custom }), custom);
});

test('readRuntimeToolDirsFromLanes reads runtime.toolDirs', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'vabes-lanes-tool-'));
  const file = path.join(dir, 'lanes.json');
  fs.writeFileSync(file, JSON.stringify({ runtime: { toolDirs: [' D:\\\\node\\\\tools ', ''] } }));
  assert.deepEqual(readRuntimeToolDirsFromLanes(file), ['D:\\\\node\\\\tools']);
});

test('monitor.mjs loads lanes through resolveMonitorLanesFile', () => {
  const monitorPath = path.join(path.dirname(import.meta.dirname), 'monitor.mjs');
  const src = fs.readFileSync(monitorPath, 'utf8');
  assert.match(src, /resolveMonitorLanesFile\s*\(\s*here\s*,\s*process\.env/);
  assert.doesNotMatch(src, /path\.join\s*\(\s*here\s*,\s*['"]lanes\.json['"]\s*\)/);
});

test('monitor.mjs merges owl workspace into resolveVabesPaths before LOGS', () => {
  const monitorPath = path.join(path.dirname(import.meta.dirname), 'monitor.mjs');
  const src = fs.readFileSync(monitorPath, 'utf8');
  const owlMerge = src.indexOf('readOwlWorkspaceForPaths');
  const logsAssign = src.search(/const\s+LOGS\s*=\s*vabesPaths\.logsDir/);
  assert.ok(owlMerge >= 0, 'readOwlWorkspaceForPaths must be called');
  assert.ok(logsAssign > owlMerge, 'readOwlWorkspaceForPaths must stand before LOGS assignment');
  assert.match(
    src,
    /resolveVabesPaths\s*\(\s*\{[\s\S]*workspace:\s*\{[\s\S]*readOwlWorkspaceForPaths\s*\(/,
  );
});