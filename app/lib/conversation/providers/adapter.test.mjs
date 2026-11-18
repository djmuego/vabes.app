import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { runProviderAdapter } from './adapter.mjs';
import { statusEvent, deltaEvent, finalEvent } from './events.mjs';

describe('conversation providers adapter contract', () => {
  it('unknown provider yields structured failure', async () => {
    const out = await runProviderAdapter({
      provider: 'unknown',
      cwd: process.cwd(),
      prompt: 'hi',
      deps: { spawnChild: async () => ({ ok: true, exitCode: 0 }) },
    });
    assert.equal(out.ok, false);
    assert.match(out.detail, /unknown-provider/);
  });

  it('unified event helpers keep shape', () => {
    assert.deepEqual(statusEvent('starting'), { type: 'status', phase: 'starting', label: 'starting' });
    assert.equal(deltaEvent('a').type, 'delta');
    assert.equal(finalEvent('ok').type, 'final');
  });
});