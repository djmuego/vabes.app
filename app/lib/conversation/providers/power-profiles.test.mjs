import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { resolveProviderProfile } from './power-profiles.mjs';

describe('power profiles', () => {
  it('defaults effort per power tier', () => {
    assert.equal(resolveProviderProfile({}, 'codex', 'economy').effort, 'low');
    assert.equal(resolveProviderProfile({}, 'codex', 'max').effort, 'high');
  });

  it('cursor default model when profile empty', () => {
    assert.equal(resolveProviderProfile({}, 'cursor', 'balanced').model, 'composer-2.5');
  });

  it('reads owl planning.providerProfiles', () => {
    const settings = {
      planning: {
        providerProfiles: {
          codex: { max: { effort: 'high' } },
        },
      },
    };
    assert.equal(resolveProviderProfile(settings, 'codex', 'max').effort, 'high');
  });
});