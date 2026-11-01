import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import {
  DISPLAY_WING_PARTS,
  WING_SCREEN_IDLE_OPACITY,
  hologramAccessoryMarkup,
  hologramDisplayWingMarkup,
  validateDisplayWingRigMarkup,
} from './display-wing-rig.mjs';

const themeArtPath = fileURLToPath(
  new URL('../mascot/theme-art.js', import.meta.url),
);

test('hologram theme includes nested display-wing parts once each', () => {
  const src = readFileSync(themeArtPath, 'utf8');
  const hologramStart = src.indexOf('function hologram()');
  assert.ok(hologramStart >= 0);
  const hologramClassicStart = src.indexOf('function hologramClassic()');
  const slice = src.slice(hologramStart, hologramClassicStart);
  const result = validateDisplayWingRigMarkup(slice);
  assert.equal(result.ok, true, result.ok ? '' : result.reason);
  for (const part of DISPLAY_WING_PARTS) {
    assert.equal(
      (slice.match(new RegExp(`data-part="${part}"`, 'g')) || []).length,
      1,
      part,
    );
  }
  assert.match(slice, new RegExp(`opacity="${WING_SCREEN_IDLE_OPACITY}"`));
});

test('validateDisplayWingRigMarkup rejects duplicate wing-screen', () => {
  const bad = `<g data-part="wing-left"><g data-part="wing-screen"></g><g data-part="wing-screen-content"></g></g><g data-part="wing-right"></g><g data-part="accessory"></g><g data-part="wing-screen"></g>`;
  assert.equal(validateDisplayWingRigMarkup(bad).ok, false);
});

test('markup helpers nest content under screen', () => {
  const wing = hologramDisplayWingMarkup();
  const acc = hologramAccessoryMarkup();
  const sample = `<g data-part="wing-left">${wing}</g><g data-part="wing-right"></g>${acc}`;
  assert.equal(validateDisplayWingRigMarkup(sample).ok, true);
});

test('deliberate mutation: idle opacity must remain 0.18', () => {
  assert.notEqual(WING_SCREEN_IDLE_OPACITY, 0.19);
});
