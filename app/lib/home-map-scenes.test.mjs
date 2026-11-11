import assert from 'node:assert/strict';
import test from 'node:test';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  DEFAULT_MAP_SCENE_ID,
  HOME_MAP_SCENES,
  ONBOARDING_GUIDE_DB_KEYS,
  SHIP_SKIN_VARIANT_IDS,
  assertMapScenesWired,
  normalizeMapSceneId,
  normalizeShipSkinVariant,
  sceneStageDataset,
} from './home-map-scenes.mjs';

test('four scene scaffolds exist with grid and backgrounds', () => {
  assert.deepEqual(Object.keys(HOME_MAP_SCENES).sort(), ['city', 'forest', 'galaxy', 'pirate']);
  for (const scene of Object.values(HOME_MAP_SCENES)) {
    assert.ok(scene.background.includes('gradient'), scene.id);
    assert.ok(scene.gridOpacity > 0 && scene.gridOpacity < 1, scene.id);
    assert.ok(scene.gridTint);
  }
});

test('pirate scene enables parrot hero skin hint', () => {
  assert.equal(HOME_MAP_SCENES.pirate.heroSkin, 'pirate-parrot');
  assert.equal(sceneStageDataset('pirate').heroSkin, 'pirate-parrot');
});

test('ship skins are 1/2/3/5 seat cosmetic hulls only', () => {
  assert.deepEqual(SHIP_SKIN_VARIANT_IDS, ['01-classic', '02-sealed', '03-compact', '04-honeycomb']);
  assert.equal(normalizeShipSkinVariant('07-solar-eight'), '04-honeycomb');
  assert.equal(normalizeShipSkinVariant('bogus'), '01-classic');
});

test('normalizeMapSceneId falls back to default scene', () => {
  assert.equal(normalizeMapSceneId('forest'), 'forest');
  assert.equal(normalizeMapSceneId(''), DEFAULT_MAP_SCENE_ID);
});

test('onboarding guide DB keys are stable', () => {
  assert.ok(ONBOARDING_GUIDE_DB_KEYS.welcome.startsWith('home.onboarding.'));
});

test('flow-home embed mounts map scenes helper', () => {
  const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
  assertMapScenesWired(fs.readFileSync(path.join(root, 'flow-home.js'), 'utf8'));
});
