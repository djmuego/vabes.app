import test from 'node:test';
import assert from 'node:assert/strict';
import {
  architectRouteMidClient,
  fourPerchesLayoutActive,
} from './home-architect-route-center.mjs';
import { resolveFourPerchCenterPoint } from './home-four-perches.mjs';

test('fourPerchesLayoutActive reads data-four-perches on root', () => {
  const doc = {
    querySelector(sel) {
      if (sel === '.vfh-root[data-four-perches="true"]') return { tagName: 'DIV' };
      return null;
    },
  };
  assert.equal(fourPerchesLayoutActive(doc), true);
  assert.equal(fourPerchesLayoutActive({ querySelector: () => null }), false);
});

test('architectRouteMidClient maps route center into stage client coords', () => {
  const stageRect = { left: 100, top: 50, width: 500, height: 295 };
  const pt = resolveFourPerchCenterPoint({ mobile: false });
  const mid = architectRouteMidClient(stageRect, { mobile: false });
  assert.ok(mid);
  assert.equal(mid.x, stageRect.left + (pt.x / 1000) * stageRect.width);
  assert.equal(mid.y, stageRect.top + (pt.y / 590) * stageRect.height);
});

test('deliberate mutation: wrong route height skews Y', () => {
  const stageRect = { left: 0, top: 0, width: 1000, height: 590 };
  const mid = architectRouteMidClient(stageRect, { mobile: false });
  const brokenY = stageRect.top + (resolveFourPerchCenterPoint({ mobile: false }).y / 1000) * stageRect.height;
  assert.notEqual(mid.y, brokenY);
});
