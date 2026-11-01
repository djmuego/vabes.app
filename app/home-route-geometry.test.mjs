import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import vm from 'node:vm';

const source = await readFile(new URL('./home-route-geometry.js', import.meta.url), 'utf8');
const context = { globalThis: {} };
vm.runInNewContext(source, context);
const routePath = context.globalThis.VabesRouteGeometry.path;

test('preserves real start and end ports even when they overlap the aura well', () => {
  const points = [{ x: 100, y: 100 }, { x: 170, y: 80 }, { x: 104, y: 102 }];
  const result = routePath(points, { well: { x: 100, y: 100, rx: 30, ry: 24 } });
  const painted = linePoints(result);
  assert.deepEqual(painted[0], points[0]);
  assert.deepEqual(painted.at(-1), points.at(-1));
});

function linePoints(path) {
  assert.match(path, /^M\s/);
  const numbers = path.match(/-?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?/gi)?.map(Number) || [];
  assert.equal((path.match(/L/g) || []).length * 2 + 2, numbers.length);
  const points = [];
  for (let i = 0; i < numbers.length; i += 2) points.push({ x: numbers[i], y: numbers[i + 1] });
  return points;
}

function sampleSegment(a, b, t) {
  return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
}

test('emits sharp polyline through each supplied waypoint without mutating inputs', () => {
  const points = [{ x: 20, y: 40 }, { x: 75, y: 15 }, { x: 120, y: 70 }];
  const original = structuredClone(points);
  const result = routePath(points);
  const painted = linePoints(result);
  assert.deepEqual(painted, points);
  assert.deepEqual(points, original);
  assert.doesNotMatch(result, /NaN|Infinity|C /);
});

test('routes a center-crossing connection around the top of the protected well', () => {
  const well = { x: 100, y: 100, rx: 30, ry: 24 };
  const result = routePath([{ x: 20, y: 100 }, { x: 180, y: 100 }], { well });
  const painted = linePoints(result);
  assert.ok(painted.length > 2);
  for (let i = 1; i < painted.length; i++) {
    for (let s = 0; s <= 20; s++) {
      const point = sampleSegment(painted[i - 1], painted[i], s / 20);
      const radius2 = ((point.x - well.x) / well.rx) ** 2 + ((point.y - well.y) / well.ry) ** 2;
      assert.ok(radius2 > 0.98, `route enters the protected well at ${point.x}, ${point.y}`);
    }
  }
  assert.ok(Math.min(...painted.map((point) => point.y)) < well.y - well.ry);
  assert.deepEqual(painted.at(-1), { x: 180, y: 100 });
});

test('waypoints dropped in the dark centre project to its perimeter and never draw through it', () => {
  const well = { x: 100, y: 100, rx: 30, ry: 24 };
  const result = routePath([{ x: 20, y: 105 }, { x: 100, y: 100 }, { x: 180, y: 95 }], { well });
  const painted = linePoints(result);
  for (let i = 1; i < painted.length; i++) for (let s = 0; s <= 30; s++) {
    const point = sampleSegment(painted[i - 1], painted[i], s / 30);
    assert.ok(((point.x - well.x) / well.rx) ** 2 + ((point.y - well.y) / well.ry) ** 2 > .99);
  }
});
