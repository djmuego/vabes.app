import test from 'node:test';
import assert from 'node:assert/strict';
import { terminalPollDelayMs } from './terminal-poll-backoff.mjs';

test('backoff steps', () => {
  assert.equal(terminalPollDelayMs(0), 260);
  assert.equal(terminalPollDelayMs(1), 1000);
  assert.equal(terminalPollDelayMs(2), 2000);
  assert.equal(terminalPollDelayMs(4), 10000);
});