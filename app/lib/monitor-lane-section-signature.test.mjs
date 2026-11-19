import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { laneSectionSignature } from './monitor-lane-section-signature.mjs';

const lane = { n: 8, dir: 'C:\\cycles\\8' };
const helpers = {
  pathJoin: path.join,
  mtimeOf: () => 1_700_000_000_000,
  readText: (p) => (p.endsWith('loop.pid') ? '4242' : ''),
  alive: () => true,
};

test('lane section signature changes when now advances with fixed log mtimes', () => {
  const t0 = 1_700_000_000_000;
  const t1 = t0 + 76 * 60_000;
  const a = laneSectionSignature([lane], t0, helpers);
  const b = laneSectionSignature([lane], t1, helpers);
  assert.notEqual(a, b);
});

test('lane section signature changes when process stops being alive', () => {
  let live = true;
  const h = {
    ...helpers,
    alive: () => live,
  };
  const a = laneSectionSignature([lane], 1_700_000_000_000, h);
  live = false;
  const b = laneSectionSignature([lane], 1_700_000_000_000, h);
  assert.notEqual(a, b);
});

test('dropping the time bucket from signature would hide stuck-lane rebuilds', () => {
  const t0 = 1_700_000_000_000;
  const t1 = t0 + 76 * 60_000;
  const withBucket = (now) => laneSectionSignature([lane], now, helpers);
  const withoutBucket = (now) => {
    const full = withBucket(now);
    const parts = full.split('|');
    return `${parts[0]}|${parts[1]}`;
  };
  assert.notEqual(withBucket(t0), withBucket(t1));
  assert.equal(withoutBucket(t0), withoutBucket(t1));
});