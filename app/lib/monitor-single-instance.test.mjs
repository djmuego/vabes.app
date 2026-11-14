import test from 'node:test';
import assert from 'node:assert/strict';
import { isHealthyBoardStatus, singleInstanceExitCode } from './monitor-single-instance.mjs';

test('second instance with a healthy first one exits 0', () => {
  const ok = {
    version: '7.2.1',
    started: Date.now(),
    projects: [],
    lanes: [],
  };
  assert.equal(isHealthyBoardStatus(ok), true);
  assert.equal(singleInstanceExitCode(true), 0);
  assert.equal(singleInstanceExitCode(false), 1);
  assert.equal(isHealthyBoardStatus({ version: 'x', started: 0 }), false);
});