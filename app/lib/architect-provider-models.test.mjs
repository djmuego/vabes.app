import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  ARCHITECT_MODEL_ID_RX,
  mergeArchitectProviderProfiles,
  modelIdsForProvider,
  resolveArchitectModelRequest,
  sanitizeProviderProfilesPatch,
  seedArchitectProviderProfiles,
} from './architect-provider-models.mjs';

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');

test('seed lists and codex models from config', () => {
  const seed = seedArchitectProviderProfiles(REPO);
  assert.deepEqual(modelIdsForProvider(seed, 'claude'), ['sonnet', 'opus', 'haiku']);
  assert.ok(modelIdsForProvider(seed, 'codex').includes('gpt-6-luna'));
  assert.deepEqual(modelIdsForProvider(seed, 'cursor'), ['composer-2.5', 'auto']);
});

test('resolve rejects forbidden char and unknown id', () => {
  const profiles = seedArchitectProviderProfiles(REPO);
  const badChar = resolveArchitectModelRequest({ channel: 'claude', modelId: 'op us', profiles, lang: 'en' });
  assert.equal(badChar.ok, false);
  const missing = resolveArchitectModelRequest({ channel: 'claude', modelId: 'gpt-99', profiles, lang: 'en' });
  assert.equal(missing.ok, false);
  const ok = resolveArchitectModelRequest({ channel: 'claude', modelId: 'opus', profiles, lang: 'en' });
  assert.equal(ok.ok, true);
  assert.equal(ok.modelId, 'opus');
  const empty = resolveArchitectModelRequest({ channel: 'cursor', modelId: '', profiles, lang: 'en' });
  assert.equal(empty.ok, true);
  assert.equal(empty.modelId, null);
});

test('sanitize provider profile patch caps models and validates default', () => {
  const patch = {
    claude: { default: 'sonnet', models: [{ id: 'sonnet', label: 'S' }] },
  };
  const r = sanitizeProviderProfilesPatch(patch, 'en', REPO);
  assert.equal(r.ok, true);
  assert.equal(r.profiles.claude.default, 'sonnet');
  const bad = sanitizeProviderProfilesPatch({
    claude: { default: 'nope', models: [{ id: 'sonnet', label: 'S' }] },
  }, 'en', REPO);
  assert.equal(bad.ok, false);
});

test('model id regex', () => {
  assert.match('composer-2.5', ARCHITECT_MODEL_ID_RX);
  assert.doesNotMatch('has space', ARCHITECT_MODEL_ID_RX);
});