import assert from 'node:assert/strict';
import test from 'node:test';
import {
  auraMagnetHitFromBox,
  documentHullMagnetRect,
  hullMagnetPadding,
  insideExpandedRect,
  resolveHullMagnetRect,
} from './home-hull-magnet.mjs';

test('insideExpandedRect respects padding on all sides', () => {
  const rect = { left: 100, top: 100, width: 80, height: 80 };
  assert.equal(insideExpandedRect(rect, 90, 140, 10), true);
  assert.equal(insideExpandedRect(rect, 80, 140, 10), false);
});

test('hullMagnetPadding scales with box size but stays at least 48px', () => {
  assert.equal(hullMagnetPadding({ width: 200, height: 200 }), 48);
  assert.equal(hullMagnetPadding({ width: 600, height: 400 }), 48);
});

test('resolveHullMagnetRect prefers fire sphere bounds over console floor', () => {
  const fire = { tag: 'fire' };
  const floor = { tag: 'floor' };
  const main = { tag: 'main', querySelector: () => floor };
  const rect = resolveHullMagnetRect(
    () => main,
    () => fire,
    (el) =>
      el.tag === 'fire'
        ? { left: 400, top: 300, width: 120, height: 120, right: 520, bottom: 420 }
        : { left: 100, top: 200, width: 260, height: 80, right: 360, bottom: 280 },
  );
  assert.equal(rect?.width, 120);
  assert.equal(rect?.left, 400);
});

test('auraMagnetHitFromBox returns architect target inside padded hull', () => {
  const box = { left: 200, top: 200, width: 100, height: 100, right: 300, bottom: 300 };
  assert.deepEqual(auraMagnetHitFromBox(box, 250, 250), { kind: 'architect' });
  assert.equal(auraMagnetHitFromBox(box, 50, 50), null);
});

test('documentHullMagnetRect reads live DOM selectors', () => {
  const doc = {
    querySelector(sel) {
      if (sel.includes('fire')) return { getBoundingClientRect: () => ({ width: 90, height: 90, left: 10, top: 10, right: 100, bottom: 100 }) };
      if (sel.includes('console')) return null;
      return null;
    },
  };
  const rect = documentHullMagnetRect(doc);
  assert.equal(rect?.width, 90);
});
