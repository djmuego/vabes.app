/** W103 display-wing runtime: pointer + board events → visual state. */

import { classifyTap, classifySwipe } from './display-wing-gesture.mjs';
import { createDisplayWingEventLedger } from './display-wing-event-ledger.mjs';
import { createDisplayWingVisualState } from './display-wing-visual.mjs';
import { integrateDisplayWingFrame } from './display-wing-theme-bind.mjs';
import { mayShowEngineerButton, ENGINEER_BUTTON_VISIBLE_MS } from './engineer-button-gate.mjs';

export function createDisplayWingRuntime(options = {}) {
  const ledger = options.ledger ?? createDisplayWingEventLedger();
  const visual = options.visual ?? createDisplayWingVisualState();
  let pointerDown = null;
  let engineerVisibleUntil = 0;
  let lastEngineerShownAtMs = options.lastEngineerShownAtMs ?? null;

  return {
    ledger,
    visual,
    get lastEngineerShownAtMs() {
      return lastEngineerShownAtMs;
    },
    onPointerDown(x, y, nowMs) {
      pointerDown = { x, y, t: nowMs };
    },
    onPointerUp(x, y, nowMs, eventId) {
      if (!pointerDown) return null;
      const elapsedMs = nowMs - pointerDown.t;
      const tap = classifyTap({
        downX: pointerDown.x,
        downY: pointerDown.y,
        upX: x,
        upY: y,
        elapsedMs,
      });
      const swipe = tap
        ? null
        : classifySwipe({
            dx: x - pointerDown.x,
            dy: y - pointerDown.y,
            pathPx: Math.hypot(x - pointerDown.x, y - pointerDown.y),
            elapsedMs,
          });
      pointerDown = null;
      const gesture = tap || swipe;
      if (!gesture) return null;
      const key = `ptr:${eventId}:${gesture.type}`;
      if (!ledger.accept(key)) return null;
      visual.trigger(gesture.type, nowMs, swipe?.direction);
      return gesture;
    },
    onBoardEvent(input) {
      const nowMs = input.nowMs;
      const key = `engineer:${input.eventId}`;
      if (ledger.has(key)) return { accepted: false, duplicate: true };
      if (
        !mayShowEngineerButton({
          owlId: input.owlId,
          workActive: input.workActive,
          eventType: input.eventType,
          synthetic: input.synthetic,
          nowMs,
          lastShownAtMs: lastEngineerShownAtMs,
        })
      ) {
        return { accepted: false };
      }
      if (!ledger.accept(key)) return { accepted: false, duplicate: true };
      lastEngineerShownAtMs = nowMs;
      engineerVisibleUntil = nowMs + ENGINEER_BUTTON_VISIBLE_MS;
      visual.trigger('command', nowMs);
      return { accepted: true, showEngineerButtonUntil: engineerVisibleUntil };
    },
    frame(parts, nowMs, opts = {}) {
      return integrateDisplayWingFrame(parts, visual, nowMs, opts);
    },
  };
}
