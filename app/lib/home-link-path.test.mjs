import assert from 'node:assert/strict';
import test from 'node:test';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import {
  chooseRoutePoints,
  clamp01,
  samplePolyline,
} from './home-link-path.mjs';

test('samplePolyline interpolates along multi-segment normalized routes', () => {
  const pts = [
    { x: 0, y: 0 },
    { x: 0.5, y: 0 },
    { x: 0.5, y: 1 },
  ];
  assert.deepEqual(samplePolyline(pts, 0), { x: 0, y: 0 });
  assert.deepEqual(samplePolyline(pts, 0.5), { x: 0.5, y: 0 });
  assert.deepEqual(samplePolyline(pts, 1), { x: 0.5, y: 1 });
});

test('chooseRoutePoints prefers visible SVG samples over wire fallback', () => {
  const wire = [
    { x: 0.1, y: 0.2 },
    { x: 0.9, y: 0.8 },
  ];
  const visible = Array.from({ length: 5 }, (_, i) => ({ x: i / 4, y: 0.5 }));
  const picked = chooseRoutePoints({ wire, visible });
  assert.deepEqual(picked, visible);
});

test('chooseRoutePoints falls back to wire when visible path is missing', () => {
  const wire = [
    { x: 0.2, y: 0.3 },
    { x: 0.7, y: 0.6 },
  ];
  assert.deepEqual(chooseRoutePoints({ wire, visible: null }), wire);
});

test('home-link-anim uses VabesHomeLinkPath for packet sampling', () => {
  const linkAnim = fs.readFileSync(
    new URL('../home-link-anim.js', import.meta.url),
    'utf8',
  );
  assert.match(linkAnim, /VabesHomeLinkPath\?\.samplePolyline/);
  assert.match(linkAnim, /VabesHomeLinkPath\?\.chooseRoutePoints/);
});

test('deliberate mutation: midpoint must not use wrong segment index', () => {
  const pts = [
    { x: 0, y: 0 },
    { x: 1, y: 0 },
  ];
  const mid = samplePolyline(pts, 0.5);
  const broken = { x: 0, y: 0.5 };
  assert.notDeepEqual(mid, broken);
  assert.ok(Math.abs(mid.x - 0.5) < 1e-9);
});
