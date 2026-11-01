import test from 'node:test';
import assert from 'node:assert/strict';
import {
  iterLogTailIsCodexExecJson,
  resolveMonitorProviderLimit,
} from './monitor-provider-limit.mjs';
import { FIXTURE_DIFF_INCIDENT } from './provider-limit-fixtures.mjs';

const NOW = Date.parse('2026-11-01T10:00:00Z');

test('unstructured limit text in iteration log does not classify', () => {
  const limitLine = "You've hit your 5-hour usage limit; resets at 2026-11-01T12:00:00Z";
  assert.equal(
    resolveMonitorProviderLimit({
      provider: 'claude',
      now: NOW,
      latestAttemptAt: NOW - 2000,
      successAt: 0,
      iterLogTail: { lines: [limitLine], mtime: NOW - 500 },
    }),
    null,
  );
});

test('iteration-052724 fixture diff in iter log stays unknown (no false quota)', () => {
  assert.equal(iterLogTailIsCodexExecJson(FIXTURE_DIFF_INCIDENT.split('\n')), false);
  assert.equal(
    resolveMonitorProviderLimit({
      provider: 'codex',
      now: NOW,
      latestAttemptAt: NOW - 60_000,
      successAt: 0,
      iterLogTail: { lines: FIXTURE_DIFF_INCIDENT.split('\n'), mtime: NOW - 500 },
    }),
    null,
  );
});

test('codex exec JSONL without schema-proven refusal stays unknown', () => {
  const jsonl = '{"type":"thread.started","thread_id":"t1"}\n{"type":"turn.completed"}';
  assert.ok(iterLogTailIsCodexExecJson(jsonl.split('\n')));
  assert.equal(
    resolveMonitorProviderLimit({
      provider: 'codex',
      now: NOW,
      latestAttemptAt: NOW - 1000,
      successAt: 0,
      iterLogTail: { lines: jsonl.split('\n'), mtime: NOW - 500 },
    }),
    null,
  );
});

test('mutation guard: unstructured logs must not use codex JSON path', () => {
  const limitLine = 'Rate limit exceeded';
  assert.equal(iterLogTailIsCodexExecJson([limitLine]), false);
});
