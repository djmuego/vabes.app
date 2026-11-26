import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  ARCHITECT_MODEL_ID_RX,
  mergeArchitectProviderProfiles,
  modelIdsForProvider,
  projectProviderProfilesPublic,
  resolveArchitectModelRequest,
  sanitizeProviderProfilesPatch,
  seedArchitectProviderProfiles,
} from './architect-provider-models.mjs';

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');

test('seed lists and codex models from config', () => {
  const seed = seedArchitectProviderProfiles(REPO);
  assert.deepEqual(modelIdsForProvider(seed, 'claude'), ['sonnet', 'opus', 'haiku']);
  const codexCfg = JSON.parse(fs.readFileSync(path.join(REPO, 'tools', 'codex-loop', 'config.json'), 'utf8'));
  const codexIds = modelIdsForProvider(seed, 'codex');
  assert.ok(codexIds.includes(String(codexCfg.model || 'gpt-6-luna').trim()));
  assert.ok(codexIds.includes(String(codexCfg.strongModel || codexCfg.model || 'gpt-6-luna').trim()));
  assert.deepEqual(modelIdsForProvider(seed, 'cursor'), ['composer-2.5', 'auto']);
});

test('sanitize caps models at twelve per provider', () => {
  const models = Array.from({ length: 14 }, (_, i) => ({ id: `m${i}`, label: `M${i}` }));
  const r = sanitizeProviderProfilesPatch({ claude: { default: 'm0', models } }, 'en', REPO);
  assert.equal(r.ok, true);
  assert.equal(r.profiles.claude.models.length, 12);
});

test('public provider projection exposes lists only', () => {
  const seed = seedArchitectProviderProfiles(REPO);
  const pub = projectProviderProfilesPublic(seed, REPO);
  for (const provider of ['claude', 'codex', 'cursor']) {
    assert.ok(pub[provider].default);
    assert.ok(pub[provider].models.length <= 12);
    for (const row of pub[provider].models) {
      assert.ok(row.id);
      assert.ok(row.label);
      assert.equal(Object.keys(row).sort().join(','), 'id,label');
    }
  }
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