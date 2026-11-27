import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  asDiskFullUserError,
  DISK_FULL_USER_MESSAGE,
  DISK_WRITE_MIN_FREE_BYTES,
  guardDiskSpace,
  isEnospcError,
  writeJsonAtomicSync,
} from './fs-disk-full.mjs';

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

test('guardDiskSpace rejects below 2 GiB', () => {
  assert.throws(() => guardDiskSpace(2_147_483_647), (e) => e.message === DISK_FULL_USER_MESSAGE);
  guardDiskSpace(2_147_483_648);
  guardDiskSpace(undefined);
});

test('writeJsonAtomicSync maps ENOSPC', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'disk-json-'));
  const file = path.join(dir, 'state.json');
  assert.throws(
    () =>
      writeJsonAtomicSync(file, { ok: 1 }, {
        freeBytes: 2_147_483_647,
      }),
    (e) => e.message === DISK_FULL_USER_MESSAGE,
  );
  writeJsonAtomicSync(file, { ok: 2 });
  assert.deepEqual(JSON.parse(fs.readFileSync(file, 'utf8')), { ok: 2 });
  fs.rmSync(dir, { recursive: true, force: true });
});