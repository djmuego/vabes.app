import test from 'node:test';
import assert from 'node:assert/strict';
import { runEmbedCheck } from './check-embeds.mjs';

test('check-embeds reports known-drift bundles without failing', () => {
  const report = runEmbedCheck();
  const known = report.results.filter((r) => r.kind === 'known-drift');
  assert.ok(known.length >= 2);
  assert.equal(known.every((r) => r.status === 'known-drift'), true);
});