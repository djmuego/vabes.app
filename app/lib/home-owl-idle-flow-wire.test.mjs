import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const flowHome = fs.readFileSync(path.join(root, 'app', 'flow-home.js'), 'utf8');
const embedList = fs.readFileSync(path.join(root, 'tools', 'embed-home-console.mjs'), 'utf8');

test('flow-home wires Home idle scheduler at production tick path', () => {
  assert.match(flowHome, /VabesHomeOwlIdleScheduler\?\.createHomeOwlIdleScheduler/);
  assert.match(flowHome, /homeIdleScheduler\?\.pickNext/);
  assert.doesNotMatch(flowHome, /idleIndex\+\+.*curious/);
});

test('embed-home-console bundles idle scheduler before flow-home', () => {
  assert.match(embedList, /app\/home-owl-idle-scheduler\.js/);
  const idxIdle = embedList.indexOf('home-owl-idle-scheduler.js');
  const idxFlow = embedList.indexOf('app/flow-home.js');
  assert.ok(idxIdle > 0 && idxFlow > idxIdle);
});
