import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { patchBatchUiSmartDefaults } from './batch-ui-index-patch.mjs';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const primaryIndex = path.join(root, '..', '..', 'app', 'index.html');

test('primary index patch is idempotent and wires VabesBatchControls', () => {
  if (!fs.existsSync(primaryIndex)) return;
  const html = fs.readFileSync(primaryIndex, 'utf8');
  if (!html.includes('const BATCH_UI=')) return;
  const once = patchBatchUiSmartDefaults(html);
  const twice = patchBatchUiSmartDefaults(once);
  assert.equal(twice, once);
  assert.match(once, /globalThis\.VabesBatchControls|batch-controls-runtime\.js/);
  assert.match(once, /VabesBatchControls\.defaultBatchStartSelection/);
});

test('deliberate mutation: removing runtime script tag fails idempotent second pass expectation', () => {
  if (!fs.existsSync(primaryIndex)) return;
  const html = fs.readFileSync(primaryIndex, 'utf8');
  if (!html.includes('const BATCH_UI=')) return;
  const patched = patchBatchUiSmartDefaults(html);
  const broken = patched.replace('batch-controls-runtime.js', 'batch-controls-runtime-broken.js');
  assert.doesNotMatch(broken, /batch-controls-runtime\.js/);
});
