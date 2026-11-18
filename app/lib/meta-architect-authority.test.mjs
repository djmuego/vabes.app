import test from 'node:test';
import assert from 'node:assert/strict';
import {
  META_ARCHITECT_OWNER_ONLY_KINDS,
  metaArchitectAuthorityPromptLines,
  planningArchitectVariant,
} from './meta-architect-authority.mjs';

test('meta-architect authority prompt lists autonomy and owner gates', () => {
  const ru = metaArchitectAuthorityPromptLines('ru').join('\n');
  assert.match(ru, /МЕТА-АРХИТЕКТОРА/);
  assert.match(ru, /СВОБОДНО/);
  assert.match(ru, /OWNER-BLOCKED/);
  assert.match(ru, /весь портфель/);
});

test('planningArchitectVariant resolves meta-architect context', () => {
  assert.equal(planningArchitectVariant('meta-architect', false), 'meta-architect');
  assert.equal(planningArchitectVariant('planning', true), 'planning');
  assert.equal(planningArchitectVariant(undefined, false), 'owl');
});

test('owner-only kinds match dashboard taxonomy', () => {
  assert.deepEqual(META_ARCHITECT_OWNER_ONLY_KINDS, ['MONEY', 'ACCESS', 'PROD', 'DATA']);
});
