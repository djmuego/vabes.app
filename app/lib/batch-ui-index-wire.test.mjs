import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
import { patchBatchUiSmartDefaults } from './batch-ui-index-patch.mjs';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const primaryIndex = path.join(root, '..', '..', 'app', 'index.html');
const worktreeIndex = path.join(root, 'app', 'index.html');
const runtimePath = path.join(root, 'app', 'batch-controls-runtime.js');

test('patch wires VabesBatchControls into BATCH_UI', () => {
  const src = fs.existsSync(worktreeIndex) ? worktreeIndex : primaryIndex;
  if (!fs.existsSync(src) || !fs.readFileSync(src, 'utf8').includes('const BATCH_UI=')) return;
  const patched = patchBatchUiSmartDefaults(fs.readFileSync(src, 'utf8'));
  assert.match(patched, /batch-controls-runtime\.js/);
  assert.match(patched, /VabesBatchControls\.isBatchStartEligible/);
  assert.match(patched, /defaultBatchStartSelection\(D\.lanes,visible\)/);
  assert.match(patched, /applyBatchCapPrefill/);
  assert.match(patched, /batchUiSuccessUx/);
  assert.doesNotMatch(patched, /const safeStart=l=>!l\.procAlive/);
});

test('batch-controls-runtime bundle parses and exposes helpers', () => {
  if (!fs.existsSync(runtimePath)) return;
  const src = fs.readFileSync(runtimePath, 'utf8');
  const ctx = { globalThis: {} };
  vm.runInNewContext(src, ctx);
  assert.equal(typeof ctx.globalThis.VabesBatchControls?.isBatchStartEligible, 'function');
  assert.equal(typeof ctx.globalThis.VabesBatchControls?.batchUiCapPrefillValue, 'function');
});

test('deliberate mutation: inline safeStart without VabesBatchControls fails parity', () => {
  const sample = {
    procAlive: false,
    power: 'down',
    guard: false,
    providerLimit: false,
    state: 'cap',
    vendor: 'cursor',
  };
  const broken = (l) => l.power === 'down' && l.vendor !== 'claude';
  if (!fs.existsSync(runtimePath)) return;
  const ctx = { globalThis: {} };
  vm.runInNewContext(fs.readFileSync(runtimePath, 'utf8'), ctx);
  const canonical = ctx.globalThis.VabesBatchControls.isBatchStartEligible(sample);
  assert.equal(broken(sample), true);
  assert.equal(canonical, false);
});
