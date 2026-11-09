import test from 'node:test';
import assert from 'node:assert/strict';
import { patchFromLlmRoute } from './settings-connections-runtime.mjs';
import { PLANNING_ARCHITECT_ROUTE_AUTO_ID } from './lib/planning-compose-options.mjs';

test('MVP auto route maps to codex subscription CLI', () => {
  const p = patchFromLlmRoute(PLANNING_ARCHITECT_ROUTE_AUTO_ID);
  assert.equal(p.reasoning.mode, 'auto');
  assert.equal(p.planning.architectChannel, 'codex');
});
