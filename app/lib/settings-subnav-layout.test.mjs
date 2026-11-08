import test from 'node:test';
import assert from 'node:assert/strict';
import {
  readSettingsNavLayout,
  resolveSettingsSubnavLayout,
} from './settings-subnav-layout.mjs';

test('readSettingsNavLayout defaults to auto', () => {
  assert.equal(readSettingsNavLayout(null), 'auto');
  assert.equal(readSettingsNavLayout('horizontal'), 'horizontal');
  assert.equal(readSettingsNavLayout('vertical'), 'vertical');
});

test('resolveSettingsSubnavLayout uses two-row grid columns on horizontal', () => {
  assert.deepEqual(resolveSettingsSubnavLayout('horizontal', true), {
    orientation: 'horizontal',
    placement: 'top',
    columns: 4,
  });
  assert.deepEqual(resolveSettingsSubnavLayout('vertical', false), {
    orientation: 'vertical',
    placement: 'side',
    columns: 1,
  });
  assert.deepEqual(resolveSettingsSubnavLayout('auto', true).placement, 'side');
  assert.deepEqual(resolveSettingsSubnavLayout('auto', false).columns, 4);
});
