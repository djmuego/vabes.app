import test from 'node:test';
import assert from 'node:assert/strict';
import { siteMachineGrowth } from '../src/layout/construction.ts';

test('site machinery grows only from reported project readiness', () => {
  assert.equal(siteMachineGrowth(null), 1);
  assert.equal(siteMachineGrowth(Number.NaN), 1);
  assert.equal(siteMachineGrowth(-1), 1);
  assert.equal(siteMachineGrowth(101), 1);
  const sizes = [0, 20, 52, 80, 100].map(siteMachineGrowth);
  assert.deepEqual(sizes, [...sizes].sort((a, b) => a - b));
  assert.ok(sizes[0] < .8);
  assert.ok(sizes.at(-1) > 1.1);
});
