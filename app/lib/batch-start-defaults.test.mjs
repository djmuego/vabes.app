import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  isBatchStartEligible,
  defaultBatchStartSelection,
  readRememberedBatchCap,
  serializeRememberedBatchCap,
  batchActionToastMessage,
  batchModelKey,
  batchCapStorageKey,
  readRememberedBatchCapForGroup,
  persistRememberedBatchCapForGroups,
} from './batch-start-defaults.mjs';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const primaryIndex = path.join(root, '..', '..', 'app', 'index.html');

test('eligible lane: down, no guard/limit, not claude', () => {
  assert.equal(
    isBatchStartEligible({ n: 1, power: 'down', procAlive: false, guard: false, providerLimit: false, state: 'idle', vendor: 'cursor' }),
    true,
  );
});

test('ineligible: daily cap state, hold, provider-limit, claude, running', () => {
  assert.equal(isBatchStartEligible({ power: 'down', state: 'cap' }), false);
  assert.equal(isBatchStartEligible({ power: 'down', state: 'hold' }), false);
  assert.equal(isBatchStartEligible({ power: 'down', state: 'provider-limit' }), false);
  assert.equal(isBatchStartEligible({ power: 'down', vendor: 'claude' }), false);
  assert.equal(isBatchStartEligible({ power: 'on', procAlive: true }), false);
  assert.equal(isBatchStartEligible({ power: 'down', guard: true }), false);
});

test('default selection pre-checks only eligible visible lanes', () => {
  const lanes = [
    { n: 1, power: 'down', procAlive: false, guard: false, providerLimit: false, state: 'idle', vendor: 'cursor' },
    { n: 2, power: 'down', procAlive: false, guard: false, providerLimit: false, state: 'cap', vendor: 'cursor' },
    { n: 3, power: 'down', procAlive: false, guard: false, providerLimit: false, state: 'idle', vendor: 'codex' },
  ];
  assert.deepEqual(defaultBatchStartSelection(lanes), [1, 3]);
  assert.deepEqual(
    defaultBatchStartSelection(lanes, { visible: (rows) => rows.filter((l) => l.n !== 3) }),
    [1],
  );
});

test('remembered cap round-trip and fallback', () => {
  assert.equal(readRememberedBatchCap(null, 30), 30);
  assert.equal(readRememberedBatchCap('42', 30), 42);
  assert.equal(readRememberedBatchCap('0', 30), 30);
  assert.equal(serializeRememberedBatchCap(15), '15');
  assert.equal(serializeRememberedBatchCap(1.9), '2');
});

test('batchCapStorageKey matches BATCH_UI modelKey tuple; isolates provider/model', () => {
  const tuple = batchModelKey('cursor', 'composer-2.5');
  assert.equal(tuple, JSON.stringify(['cursor', 'composer-2.5']));
  assert.equal(batchCapStorageKey('cursor', 'composer-2.5'), `batchControls.lastCap:${tuple}`);
  assert.equal(batchCapStorageKey('cursor', 'composer-2.5'), batchCapStorageKey('cursor', 'composer-2.5'));
  assert.notEqual(batchCapStorageKey('cursor', 'composer-2.5'), batchCapStorageKey('codex', 'composer-2.5'));
  assert.notEqual(batchCapStorageKey('cursor', ''), batchCapStorageKey('cursor', 'gpt'));
});

test('same provider/model pair shares storage across projects', () => {
  const store = new Map();
  const key = batchCapStorageKey('cursor', 'm');
  persistRememberedBatchCapForGroups(
    (k, v) => store.set(k, v),
    [
      { vendor: 'cursor', model: 'm', key: 'luna' },
      { vendor: 'cursor', model: 'm', key: 'vabes' },
    ],
    25,
  );
  assert.equal(store.size, 1);
  assert.equal(store.get(key), '25');
  assert.equal(
    readRememberedBatchCapForGroup((k) => store.get(k), 'cursor', 'm', 30),
    25,
  );
});

test('multi-group cap action writes each distinct pair', () => {
  const store = new Map();
  persistRememberedBatchCapForGroups(
    (k, v) => store.set(k, v),
    [
      { vendor: 'cursor', model: 'a' },
      { vendor: 'cursor', model: 'b' },
      { vendor: 'codex', model: 'a' },
    ],
    40,
  );
  assert.equal(store.size, 3);
  assert.equal(readRememberedBatchCapForGroup((k) => store.get(k), 'cursor', 'b', 30), 40);
  assert.equal(readRememberedBatchCapForGroup((k) => store.get(k), 'codex', 'a', 30), 40);
  assert.equal(readRememberedBatchCapForGroup((k) => store.get(k), 'codex', 'z', 30), 30);
});

test('deliberate mutation: global BATCH_CAP_STORAGE_KEY does not isolate groups', () => {
  const globalOnly = (pairs) => {
    const store = new Map();
    for (const p of pairs) store.set('batchControls.lastCap', String(99));
    const a = readRememberedBatchCap(store.get('batchControls.lastCap'), 30);
    const b = readRememberedBatchCap(store.get('batchControls.lastCap'), 30);
    return a === b;
  };
  const keyed = (pairs) => {
    const store = new Map();
    persistRememberedBatchCapForGroups((k, v) => store.set(k, v), pairs, 11);
    persistRememberedBatchCapForGroups((k, v) => store.set(k, v), [{ vendor: 'codex', model: 'x' }], 22);
    return {
      cursor: readRememberedBatchCapForGroup((k) => store.get(k), 'cursor', 'a', 30),
      codex: readRememberedBatchCapForGroup((k) => store.get(k), 'codex', 'x', 30),
    };
  };
  assert.equal(globalOnly([{ vendor: 'cursor' }, { vendor: 'codex' }]), true);
  const v = keyed([{ vendor: 'cursor', model: 'a' }]);
  assert.equal(v.cursor, 11);
  assert.equal(v.codex, 22);
});

test('toast message is one short line', () => {
  assert.match(batchActionToastMessage({ action: 'start', successCount: 2, lang: 'ru' }), /Запущено 2/);
  assert.match(batchActionToastMessage({ action: 'stop', successCount: 1, lang: 'en' }), /Stopped 1 run$/);
  assert.equal(batchActionToastMessage({ action: 'start', successCount: 0 }), '');
});

test('deliberate mutation: treating cap state as eligible fails', () => {
  const broken = (l) => l.power === 'down' && l.vendor !== 'claude';
  assert.notEqual(
    broken({ power: 'down', state: 'cap', vendor: 'cursor' }),
    isBatchStartEligible({ power: 'down', state: 'cap', vendor: 'cursor', procAlive: false, guard: false, providerLimit: false }),
  );
});

test('primary index BATCH_UI safeStart delegates to VabesBatchControls when present', () => {
  if (!fs.existsSync(primaryIndex)) return;
  const html = fs.readFileSync(primaryIndex, 'utf8');
  if (!html.includes('const BATCH_UI=')) return;
  assert.match(html, /const safeStart=l=>VabesBatchControls\.isBatchStartEligible\(l\);/);
  assert.match(html, /globalThis\.VabesBatchControls|batch-controls-runtime\.js/);
});
