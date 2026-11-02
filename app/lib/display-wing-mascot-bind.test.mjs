import assert from 'node:assert/strict';
import test from 'node:test';
import { parseDisplayWingBoardLine } from './display-wing-board-parse.mjs';
import {
  DISPLAY_WING_BOARD_EVENT,
  attachDisplayWingProductionBinding,
  createDisplayWingRuntime,
} from './display-wing-mascot-bind.mjs';
import { WING_SCREEN_ACTIVE_OPACITY } from './display-wing-rig.mjs';

test('parseDisplayWingBoardLine accepts architect decisions and handoffs only', () => {
  assert.deepEqual(
    parseDisplayWingBoardLine('- 2026-11-02 ARCHITECT DECISION W103: scoped GO'),
    { eventType: 'ARCHITECT DECISION', eventId: '- 2026-11-02 ARCHITECT DECISION W103: scoped GO' },
  );
  assert.deepEqual(parseDisplayWingBoardLine('HANDOFF lane K → C'), {
    eventType: 'HANDOFF',
    eventId: 'HANDOFF lane K → C',
  });
  assert.equal(parseDisplayWingBoardLine('READY FOR REVIEW cursor/foo'), null);
});

test('production binding dispatches tap through wing-screen pointer handlers', () => {
  const rt = createDisplayWingRuntime();
  const listeners = new Map();
  const wing = {
    attrs: new Map(),
    setAttribute(name, value) {
      this.attrs.set(name, value);
    },
    addEventListener(type, fn) {
      listeners.set(type, fn);
    },
    removeEventListener(type) {
      listeners.delete(type);
    },
  };
  let nowMs = 1000;
  const detach = attachDisplayWingProductionBinding({
    wingScreenPart: wing,
    runtime: rt,
    getWorkActive: () => true,
    now: () => nowMs,
    eventTarget: {
      addEventListener() {},
      removeEventListener() {},
    },
  });
  assert.equal(wing.attrs.get('style'), 'pointer-events:auto');
  listeners.get('pointerdown')({ button: 0, clientX: 0, clientY: 0 });
  nowMs = 1100;
  listeners.get('pointerup')({ button: 0, clientX: 0, clientY: 0 });
  assert.equal(rt.visual.sample(nowMs).wingScreenOpacity, WING_SCREEN_ACTIVE_OPACITY);
  detach();
});

test('production binding maps vabes-board-line to engineer command once', () => {
  const rt = createDisplayWingRuntime();
  const boardEvents = [];
  const wing = {
    setAttribute() {},
    addEventListener() {},
    removeEventListener() {},
  };
  let nowMs = 5000;
  attachDisplayWingProductionBinding({
    wingScreenPart: wing,
    runtime: rt,
    owlId: 'vabes',
    getWorkActive: () => true,
    now: () => nowMs,
    boardEventName: DISPLAY_WING_BOARD_EVENT,
    eventTarget: {
      addEventListener(type, fn) {
        if (type === DISPLAY_WING_BOARD_EVENT) boardEvents.push(fn);
      },
      removeEventListener() {},
    },
  });
  const line = '- 2026-11-02 ARCHITECT DECISION W103-DISPLAY-WING: GO';
  boardEvents[0]({ detail: { line } });
  boardEvents[0]({ detail: { line } });
  assert.equal(rt.visual.sample(nowMs).wingScreenOpacity, WING_SCREEN_ACTIVE_OPACITY);
  nowMs = 5001;
  const second = rt.onBoardEvent({
    owlId: 'vabes',
    workActive: true,
    eventType: 'ARCHITECT DECISION',
    synthetic: false,
    eventId: line,
    nowMs,
  });
  assert.equal(second.duplicate, true);
});

test('deliberate mutation: board event constant must stay vabes-board-line', () => {
  assert.equal(DISPLAY_WING_BOARD_EVENT, 'vabes-board-line');
  assert.notEqual(DISPLAY_WING_BOARD_EVENT, 'vabes-board-feed');
});
