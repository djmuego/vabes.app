import assert from 'node:assert/strict';
import test from 'node:test';
import {
  MAP_ZOOM_MAX,
  MAP_ZOOM_MIN,
  MAP_ZOOM_LAYOUT_EVENT,
  assertMapZoomWired,
  clampMapZoom,
  computeMapZoomScroll,
  mapZoomTransformStyle,
  roundMapZoom,
} from './home-map-zoom.mjs';

test('clampMapZoom enforces workspace bounds', () => {
  assert.equal(clampMapZoom(0.1), MAP_ZOOM_MIN);
  assert.equal(clampMapZoom(9), MAP_ZOOM_MAX);
  assert.equal(clampMapZoom('1.25'), 1.25);
});

test('roundMapZoom rounds after clamp', () => {
  assert.equal(roundMapZoom(1.23456), 1.23);
  assert.equal(roundMapZoom(0.1), MAP_ZOOM_MIN);
});

test('computeMapZoomScroll preserves focal world coordinates when zooming in', () => {
  const scroll = computeMapZoomScroll({
    zoom: 1.5,
    previousZoom: 1,
    viewportWidth: 800,
    viewportHeight: 600,
    scrollLeft: 100,
    scrollTop: 50,
    focusOffsetX: 400,
  });
  assert.equal(scroll.scrollLeft, 350);
  assert.equal(scroll.scrollTop, 225);
});

test('computeMapZoomScroll resets horizontal scroll when zooming out below 1', () => {
  const scroll = computeMapZoomScroll({
    zoom: 0.8,
    previousZoom: 1.2,
    viewportWidth: 640,
    viewportHeight: 480,
    scrollLeft: 200,
    scrollTop: 120,
    focusOffsetX: 320,
  });
  assert.equal(scroll.scrollLeft, 0);
  assert.ok(scroll.scrollTop >= 0);
});

test('mapZoomTransformStyle clears transform at 100%', () => {
  assert.deepEqual(mapZoomTransformStyle(1), { transform: '', transformOrigin: '', datasetZoom: '' });
  assert.match(mapZoomTransformStyle(1.2).transform, /^scale\(1\.2\)$/);
});

test('mutation guard: missing flow-home mount fails assertMapZoomWired', () => {
  assert.throws(() => assertMapZoomWired('const stage = 1;'), /VabesHomeMapZoom/);
});

test('MAP_ZOOM_LAYOUT_EVENT is stable for embed parity', () => {
  assert.equal(MAP_ZOOM_LAYOUT_EVENT, 'vabes:home-map-zoom');
});
