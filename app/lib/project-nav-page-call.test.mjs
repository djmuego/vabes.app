import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const appDir = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const html = fs.readFileSync(path.join(appDir, 'index.html'), 'utf8');

test('loadUiProjectNavV2 matches the candidate default on the live page script', () => {
  const match = html.match(/function loadUiProjectNavV2\(\)\{return ls\('ui\.projectNavV2','([^']+)'\)==='1';\}/);
  assert.ok(match, 'loadUiProjectNavV2 helper exists on the page');
  assert.equal(match[1], '1', 'default storage value is on on the candidate');
  const storage = new Map();
  const context = vm.createContext({
    ls(key, fallback) {
      return storage.has(`tb6.${key}`) ? storage.get(`tb6.${key}`) : fallback;
    },
    lsSet(key, value) {
      storage.set(`tb6.${key}`, String(value));
    },
  });
  vm.runInContext(match[0], context);
  assert.equal(vm.runInContext('loadUiProjectNavV2()', context), true);
  vm.runInContext("lsSet('ui.projectNavV2','0')", context);
  assert.equal(vm.runInContext('loadUiProjectNavV2()', context), false);
  vm.runInContext("lsSet('ui.projectNavV2','1')", context);
  assert.equal(vm.runInContext('loadUiProjectNavV2()', context), true);
});