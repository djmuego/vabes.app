import test from 'node:test';
import assert from 'node:assert/strict';
import { onStreet, reverseStreet, routeStreet, streetBlock } from '../src/layout/groundStreets.ts';
import { groundPoint } from '../src/components/groundCrewMotion.ts';

test('work route takes a street with room for the crew', () => {
  const card = streetBlock({ x: 0, y: 120 }, { w: 336, h: 158 });
  const from = { x: 100, y: 50 };
  const to = { x: 305, y: 333 };
  const path = routeStreet(from, to, [card], 75, 382);
  assert.ok(path);
  assert.deepEqual(path.points, [from, {x:100,y:75}, {x:382,y:75}, {x:382,y:333}, to]);
  const back = reverseStreet(path);
  assert.equal(back.distance, path.distance);
  assert.deepEqual(back.points[0], to);
  assert.deepEqual(back.points.at(-1), from);
});

test('a dragged card blocking a road is bypassed while an occupied stop is skipped', () => {
  const from = { x: -35, y: 10 };
  const to = { x: 120, y: 200 };
  const blocks = [streetBlock({ x: 5, y: 0 }, {w:40,h:40}), streetBlock({x:78,y:100},{w:60,h:30})];
  const path = routeStreet(from, to, blocks, 10, 100);
  assert.ok(path);
  assert.deepEqual(path.points[0], from);
  assert.deepEqual(path.points.at(-1), to);
  for (let i = 0; i <= 160; i++) assert.ok(onStreet(groundPoint(path, i / 160), blocks), String(i));
  assert.equal(routeStreet(from, { x: 25, y: 50 }, blocks, 10, 100), null);
});
