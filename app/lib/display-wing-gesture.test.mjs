import assert from 'node:assert/strict';
import test from 'node:test';
import {
  TAP_MAX_OFFSET_PX,
  TAP_MAX_MS,
  SWIPE_MIN_PATH_PX,
  SWIPE_MIN_MS,
  SWIPE_MAX_MS,
  classifyTap,
  classifySwipe,
  pointerMayEmitGesture,
} from './display-wing-gesture.mjs';
import { createDisplayWingEventLedger } from './display-wing-event-ledger.mjs';
import {
  ENGINEER_BUTTON_COOLDOWN_MS,
  mayShowEngineerButton,
} from './engineer-button-gate.mjs';

test('tap accepted at 8px and 350ms boundaries', () => {
  assert.ok(classifyTap({ downX: 0, downY: 0, upX: 8, upY: 0, elapsedMs: 350 }));
  assert.equal(
    classifyTap({ downX: 0, downY: 0, upX: 9, upY: 0, elapsedMs: 200 }),
    null,
  );
  assert.equal(
    classifyTap({ downX: 0, downY: 0, upX: 0, upY: 0, elapsedMs: 351 }),
    null,
  );
});

test('swipe rejected at 31px and 601ms; accepted at 32px within window', () => {
  assert.equal(
    classifySwipe({ dx: -31, dy: 0, pathPx: 31, elapsedMs: 200 }),
    null,
  );
  assert.equal(
    classifySwipe({ dx: -32, dy: 0, pathPx: 32, elapsedMs: 601 }),
    null,
  );
  assert.equal(
    classifySwipe({ dx: -32, dy: 0, pathPx: 32, elapsedMs: 99 }),
    null,
  );
  assert.deepEqual(classifySwipe({ dx: -40, dy: 2, pathPx: 40, elapsedMs: 200 }), {
    type: 'swipe',
    part: 'wing-screen',
    direction: 'left',
  });
  assert.deepEqual(classifySwipe({ dx: 2, dy: 50, pathPx: 50, elapsedMs: 150 }), {
    type: 'swipe',
    part: 'wing-screen',
    direction: 'down',
  });
});

test('command never comes from pointer classifier', () => {
  assert.equal(pointerMayEmitGesture('tap'), true);
  assert.equal(pointerMayEmitGesture('swipe'), true);
  assert.equal(pointerMayEmitGesture('command'), false);
});

test('duplicate event IDs produce one acceptance', () => {
  const ledger = createDisplayWingEventLedger();
  assert.equal(ledger.accept('evt-1'), true);
  assert.equal(ledger.accept('evt-1'), false);
  assert.equal(ledger.has('evt-1'), true);
});

test('engineer button gate: vabes work events only', () => {
  const base = {
    owlId: 'vabes',
    workActive: true,
    eventType: 'ARCHITECT DECISION',
    synthetic: false,
    nowMs: 1_000_000,
    lastShownAtMs: null,
  };
  assert.equal(mayShowEngineerButton(base), true);
  assert.equal(mayShowEngineerButton({ ...base, owlId: 'ada' }), false);
  assert.equal(mayShowEngineerButton({ ...base, workActive: false }), false);
  assert.equal(mayShowEngineerButton({ ...base, synthetic: true }), false);
  assert.equal(
    mayShowEngineerButton({
      ...base,
      lastShownAtMs: 1_000_000 - ENGINEER_BUTTON_COOLDOWN_MS + 1,
    }),
    false,
  );
  assert.equal(
    mayShowEngineerButton({
      ...base,
      lastShownAtMs: 1_000_000 - ENGINEER_BUTTON_COOLDOWN_MS,
    }),
    true,
  );
});

test('deliberate mutation guard: 9px tap must stay rejected at 8px boundary', () => {
  assert.equal(
    classifyTap({ downX: 0, downY: 0, upX: TAP_MAX_OFFSET_PX + 1, upY: 0, elapsedMs: 100 }),
    null,
  );
});
