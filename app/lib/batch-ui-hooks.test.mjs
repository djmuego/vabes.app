import test from 'node:test';
import assert from 'node:assert/strict';
import {
  batchUiSafeStart,
  batchUiDefaultSelectedNs,
  batchUiCapPrefillValue,
  batchUiPersistCap,
  batchUiSuccessUx,
} from './batch-ui-hooks.mjs';
import { isBatchStartEligible } from './batch-start-defaults.mjs';

const okLane = {
  n: 1,
  power: 'down',
  procAlive: false,
  guard: false,
  providerLimit: false,
  state: 'idle',
  vendor: 'cursor',
  model: 'composer-2.5',
};

test('batchUiSafeStart matches isBatchStartEligible', () => {
  assert.equal(batchUiSafeStart(okLane), isBatchStartEligible(okLane));
  assert.equal(batchUiSafeStart({ ...okLane, state: 'hold' }), false);
});

test('batchUiDefaultSelectedNs pre-checks eligible visible lanes only', () => {
  const lanes = [
    okLane,
    { ...okLane, n: 2, state: 'cap' },
    { ...okLane, n: 3, key: 'luna', vendor: 'codex' },
  ];
  const visible = () => lanes.filter((l) => l.n !== 3);
  assert.deepEqual(batchUiDefaultSelectedNs(lanes, visible), [1]);
});

test('batchUiCapPrefillValue uses model filter key tuple', () => {
  const store = new Map();
  const modelFilter = JSON.stringify(['cursor', 'composer-2.5']);
  store.set('batchControls.lastCap:' + modelFilter, '42');
  const readAtKey = (k) => (store.has(k) ? store.get(k) : null);
  assert.equal(
    batchUiCapPrefillValue({
      modelFilter,
      vendorFilter: '',
      lanes: [okLane],
      visibleFn: () => [okLane],
      readAtKey,
    }),
    42,
  );
});

test('batchUiPersistCap writes per provider/model pair', () => {
  const store = new Map();
  const writeAtKey = (k, v) => store.set(k, v);
  batchUiPersistCap({
    selectedLanes: [
      { vendor: 'cursor', model: 'a' },
      { vendor: 'cursor', model: 'a', key: 'vabes' },
      { vendor: 'codex', model: 'gpt' },
    ],
    capValue: 25,
    writeAtKey,
  });
  assert.equal(store.size, 2);
  assert.equal(store.get('batchControls.lastCap:["cursor","a"]'), '25');
  assert.equal(store.get('batchControls.lastCap:["codex","gpt"]'), '25');
});

test('batchUiSuccessUx toast and close timing for start/stop', () => {
  const start = batchUiSuccessUx({ action: 'start', successCount: 3, lang: 'ru' });
  assert.equal(start.show, true);
  assert.match(start.message, /Запущено 3/);
  assert.equal(start.closeDelayMs, 1500);
  assert.equal(batchUiSuccessUx({ action: 'start', successCount: 0 }).show, false);
});

test('cap-state lane is not in default selection', () => {
  const lanes = [{ ...okLane, state: 'cap' }, { ...okLane, n: 2 }];
  assert.deepEqual(batchUiDefaultSelectedNs(lanes, () => lanes), [2]);
});
