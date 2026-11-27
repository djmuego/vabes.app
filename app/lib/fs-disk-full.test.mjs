import test from 'node:test';
import assert from 'node:assert/strict';
import { asDiskFullUserError, DISK_FULL_USER_MESSAGE, isEnospcError } from './fs-disk-full.mjs';

test('ENOSPC maps to user message', () => {
  const err = asDiskFullUserError(Object.assign(new Error('write'), { code: 'ENOSPC' }));
  assert.equal(isEnospcError(err.cause), true);
  assert.equal(err.message, DISK_FULL_USER_MESSAGE);
  assert.equal(err.code, 'DISK_FULL');
});

test('other errors pass through', () => {
  const err = new Error('nope');
  assert.equal(asDiskFullUserError(err), err);
});