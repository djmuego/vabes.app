import test from 'node:test';
import assert from 'node:assert/strict';
import {
  layoutFourHomePerches,
  resolveFourPerchCenterPoint,
  fourPerchRouteCenter,
} from './home-four-perches.mjs';
import { fourHomeRoster, FOUR_HOME_CHARACTER_IDS } from './vabes-family-display.mjs';

test('four home roster preserves approved V/A/B/E order and Bytey classic hologram theme', () => {
  const ru = fourHomeRoster('ru');
  assert.deepEqual(
    ru.map((r) => r.id),
    FOUR_HOME_CHARACTER_IDS,
  );
  assert.equal(ru[0].name, 'Вабес');
  assert.equal(ru[2].theme, 'hologram-classic');
  assert.equal(ru.filter((r) => r.controller).length, 1);
  const en = fourHomeRoster('en');
  assert.equal(en[1].name, 'Ada');
  assert.equal(en[3].role, 'Review and security');
});

test('desktop layout exposes four distinct themes with one controller slot', () => {
  const slots = layoutFourHomePerches({ mobile: false });
  assert.equal(slots.length, 4);
  assert.equal(new Set(slots.map((s) => s.theme)).size, 4);
  assert.equal(slots.filter((s) => s.controller).length, 1);
  assert.equal(slots[0].theme, 'natural');
  for (const slot of slots) {
    assert.ok(slot.leftPct > 0 && slot.leftPct < 100);
    assert.ok(slot.topPct > 0 && slot.topPct < 100);
    assert.ok(slot.sizePx >= 100);
  }
});

test('mobile layout uses four separated slots without horizontal edge collision', () => {
  const slots = layoutFourHomePerches({ mobile: true });
  const lefts = slots.map((s) => s.leftPct);
  assert.ok(Math.min(...lefts) >= 20);
  assert.ok(Math.max(...lefts) <= 80);
  assert.equal(new Set(lefts).size, 2);
});

test('route center maps into flow-home coordinate space', () => {
  const desktop = resolveFourPerchCenterPoint({ mobile: false });
  assert.equal(desktop.x, 500);
  assert.ok(desktop.y > 240 && desktop.y < 280);
  const mobile = resolveFourPerchCenterPoint({ mobile: true });
  assert.equal(mobile.x, 300);
  assert.equal(mobile.y, 500);
  assert.deepEqual(fourPerchRouteCenter({ mobile: true }), { xPct: 50, yPct: 50 });
});

test('deliberate mutation: only vabes may be the controller slot', () => {
  const slots = layoutFourHomePerches({ mobile: false });
  const valid = (list) => list.every((s) => s.controller === (s.id === 'vabes'));
  assert.ok(valid(slots));
  const broken = slots.map((s) => (s.id === 'ada' ? { ...s, controller: true } : s));
  assert.equal(valid(broken), false);
});
