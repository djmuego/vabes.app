import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import {
  assertMapZoomDispatchesLayoutEvent,
  assertMapZoomLayoutHook,
  assertMapZoomWired,
} from './home-map-zoom.mjs';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const flowHome = fs.readFileSync(path.join(root, 'app', 'flow-home.js'), 'utf8');
const embedList = fs.readFileSync(path.join(root, 'tools', 'embed-home-console.mjs'), 'utf8');

test('flow-home mounts map zoom on workspace viewport', () => {
  assertMapZoomWired(flowHome);
  assert.match(flowHome, /mapZoom\s*=\s*globalThis\.VabesHomeMapZoom\?\.mount\(stage/);
});

test('embed-home-console bundles map zoom before flow-home', () => {
  assert.match(embedList, /app\/home-map-zoom\.js/);
  const zoomIdx = embedList.indexOf('home-map-zoom.js');
  const flowIdx = embedList.lastIndexOf('app/flow-home.js');
  assert.ok(zoomIdx > 0 && flowIdx > zoomIdx);
});

test('map zoom runtime dispatches layout event; flow-home relayouts connections', () => {
  const runtime = fs.readFileSync(path.join(root, 'app', 'home-map-zoom.js'), 'utf8');
  assertMapZoomDispatchesLayoutEvent(runtime);
  assertMapZoomLayoutHook(flowHome);
});

test('mutation guard: flow-home without map-zoom relayout hook fails', () => {
  assert.throws(() => assertMapZoomLayoutHook(flowHome.replace('vabes:home-map-zoom', '')), /relayout connections/);
});
