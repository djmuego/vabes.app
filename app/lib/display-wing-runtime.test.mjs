import assert from 'node:assert/strict';
import test from 'node:test';
import {
  WING_SCREEN_IDLE_OPACITY,
  WING_SCREEN_ACTIVE_OPACITY,
  GESTURE_FLASH_MS,
} from './display-wing-rig.mjs';
import { createDisplayWingVisualState } from './display-wing-visual.mjs';
import { applyDisplayWingVisualToParts } from './display-wing-theme-bind.mjs';
import { createDisplayWingRuntime } from './display-wing-runtime.mjs';

test('visual state brightens during flash then returns to idle', () => {
  const visual = createDisplayWingVisualState();
  const t0 = 10_000;
  visual.trigger('tap', t0);
  assert.equal(visual.sample(t0).wingScreenOpacity, WING_SCREEN_ACTIVE_OPACITY);
  assert.equal(visual.sample(t0 + GESTURE_FLASH_MS - 1).wingScreenOpacity, WING_SCREEN_ACTIVE_OPACITY);
  assert.equal(visual.sample(t0 + GESTURE_FLASH_MS + 500).wingScreenOpacity, WING_SCREEN_IDLE_OPACITY);
});

test('swipe shifts content until gesture window ends', () => {
  const visual = createDisplayWingVisualState();
  visual.trigger('swipe', 1000, 'left');
  assert.equal(visual.sample(1001).contentTranslateX, -12);
  assert.equal(visual.sample(2000).contentTranslateX, 0);
});

test('theme bind writes opacity and transform on wing parts', () => {
  const attrs = new Map();
  const parts = {
    'wing-screen': {
      setAttribute(name, value) {
        attrs.set(`screen:${name}`, value);
      },
    },
    'wing-screen-content': {
      setAttribute(name, value) {
        attrs.set(`content:${name}`, value);
      },
      removeAttribute(name) {
        attrs.delete(`content:${name}`);
      },
    },
  };
  applyDisplayWingVisualToParts(parts, {
    wingScreenOpacity: 0.9,
    contentTranslateX: 12,
  });
  assert.equal(attrs.get('screen:opacity'), '0.9');
  assert.equal(attrs.get('content:transform'), 'translate(12 0)');
});

test('runtime dedupes pointer gestures and engineer commands', () => {
  const rt = createDisplayWingRuntime();
  rt.onPointerDown(0, 0, 100);
  const first = rt.onPointerUp(0, 0, 200, 'e1');
  const dup = rt.onPointerUp(0, 0, 200, 'e1');
  assert.deepEqual(first, { type: 'tap', part: 'wing-screen' });
  assert.equal(dup, null);

  const cmd = rt.onBoardEvent({
    owlId: 'vabes',
    workActive: true,
    eventType: 'ARCHITECT DECISION',
    synthetic: false,
    eventId: 'dec-1',
    nowMs: 5000,
  });
  assert.equal(cmd.accepted, true);
  assert.equal(
    rt.onBoardEvent({
      owlId: 'vabes',
      workActive: true,
      eventType: 'ARCHITECT DECISION',
      synthetic: false,
      eventId: 'dec-1',
      nowMs: 5001,
    }).duplicate,
    true,
  );
});

test('deliberate mutation guard: idle opacity must stay 0.18 not 1', () => {
  const visual = createDisplayWingVisualState();
  assert.equal(visual.sample(0).wingScreenOpacity, WING_SCREEN_IDLE_OPACITY);
  assert.notEqual(WING_SCREEN_IDLE_OPACITY, WING_SCREEN_ACTIVE_OPACITY);
});
