import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  findLegacyIdentityNeedles,
  LEGACY_IDENTITY_EN,
  LEGACY_IDENTITY_RU,
  PULT_SOURCE_PATHS,
} from './brand-text-pult-copy.mjs';

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');

test('Pult sources use hero/Vabes identity copy, not legacy owl-as-product strings', () => {
  const ruHits = findLegacyIdentityNeedles(repoRoot, LEGACY_IDENTITY_RU);
  const enHits = findLegacyIdentityNeedles(repoRoot, LEGACY_IDENTITY_EN);
  assert.deepEqual(ruHits, [], `legacy RU: ${JSON.stringify(ruHits)}`);
  assert.deepEqual(enHits, [], `legacy EN: ${JSON.stringify(enHits)}`);
});

test('approved replacements are present in flow-home and home-sphere', () => {
  const flowHome = fs.readFileSync(path.join(repoRoot, 'app/flow-home.js'), 'utf8');
  assert.match(flowHome, /Vabes следит/);
  assert.match(flowHome, /Vabes keeps watch/);
  assert.match(flowHome, /Герой на рабочем столе/);
  assert.match(flowHome, /Hero on your desktop/);

  const sphere = fs.readFileSync(path.join(repoRoot, 'app/home-sphere.js'), 'utf8');
  assert.match(sphere, /Свободные герои/);
});

test('mutation: legacy tagline needle must fail when reintroduced', () => {
  const broken = findLegacyIdentityNeedles(repoRoot, ['Агенты строят. Сова следит.']);
  assert.equal(broken.length, 0);
  assert.notEqual(broken.length, PULT_SOURCE_PATHS.length);
});
