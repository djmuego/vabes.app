import test from 'node:test';
import assert from 'node:assert/strict';
import { AUD21_MIN_TARGET_CSS, findSubMinTargetRules } from './ui-layout-min-targets.mjs';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

test('AUD-21 override block has no sub-32 min-height', () => {
  const bad = findSubMinTargetRules(AUD21_MIN_TARGET_CSS);
  assert.equal(bad.length, 0, JSON.stringify(bad));
});

test('ui-probe fixture passes after overrides', () => {
  const fixture = fs.readFileSync(
    path.join(path.dirname(fileURLToPath(import.meta.url)), '../../tools/ui-probe-fixture.css'),
    'utf8',
  );
  const merged = fixture + '\n' + AUD21_MIN_TARGET_CSS;
  const bad = findSubMinTargetRules(merged);
  const scoped = bad.filter((b) => !b.selector.includes('bad-fixture'));
  assert.equal(scoped.length, 0, JSON.stringify(scoped));
});