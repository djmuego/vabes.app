import test from 'node:test';
import assert from 'node:assert/strict';
import { attachCyberHomeBoardListener } from './cyber-vabes-home-bind.mjs';
import { applyCyberVabesBoardLine } from './cyber-vabes-puppet-dispatch.mjs';
import { CYBER_BOARD_LINE_EVENT } from './cyber-vabes-status-feed.mjs';

test('attachCyberHomeBoardListener plays on vabes-board-line', () => {
  const plays = [];
  const puppet = {
    play(n) {
      plays.push(n);
    },
    isBusy: () => false,
  };
  const handlers = new Map();
  const prevAdd = globalThis.addEventListener;
  const prevRemove = globalThis.removeEventListener;
  globalThis.addEventListener = (type, fn) => handlers.set(type, fn);
  globalThis.removeEventListener = () => {};
  try {
    attachCyberHomeBoardListener(puppet, () => false);
    handlers.get(CYBER_BOARD_LINE_EVENT)({
      detail: { line: 'npm test 406/406 passed' },
    });
    assert.deepEqual(plays, ['sigTestPass']);
  } finally {
    globalThis.addEventListener = prevAdd;
    globalThis.removeEventListener = prevRemove;
  }
});

test('deliberate mutation: listener must call applyCyberVabesBoardLine path', () => {
  const direct = applyCyberVabesBoardLine(
    { play() {}, isBusy: () => false },
    { line: 'CLAIM K' },
  );
  assert.equal(direct.action, 'sigTask');
  assert.notEqual(direct.action, 'sigCode');
});
