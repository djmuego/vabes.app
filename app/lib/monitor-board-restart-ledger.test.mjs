import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { appendBoardRestartEntry, readBoardRestartEntries, restartOriginFromEnv } from './monitor-board-restart-ledger.mjs';

test('restart origin comes from launch env, sanitized, with defaults', () => {
  assert.deepEqual(restartOriginFromEnv({}), { by: 'monitor', reason: 'start' });
  assert.deepEqual(
    restartOriginFromEnv({ VABES_RESTART_BY: 'restart-server.ps1', VABES_RESTART_REASON: 'launch-script"\n<x>' }),
    { by: 'restart-server.ps1', reason: 'launch-scriptx' },
  );
  assert.equal(restartOriginFromEnv({ VABES_RESTART_BY: 'a'.repeat(300) }).by.length, 80);
  assert.deepEqual(
    restartOriginFromEnv({ VABES_RESTART_BY: 'board-watchdog', VABES_RESTART_REASON: 'обновление кандидата' }),
    { by: 'board-watchdog', reason: 'обновление кандидата' },
  );
});

test('restart origin writes through to ledger JSON', () => {
  const dir = mkdtempSync(path.join(tmpdir(), 'vabes-restart-origin-'));
  const file = path.join(dir, 'board-restarts.jsonl');
  const origin = restartOriginFromEnv({ VABES_RESTART_BY: 'restart-server.ps1', VABES_RESTART_REASON: 'night-agent' });
  appendBoardRestartEntry(file, { at: '2026-12-10T00:00:00.000Z', ...origin, version: '7.0.0', clientBuild: 'x', node: '24.20.0' });
  assert.deepEqual(readBoardRestartEntries(file)[0], {
    at: '2026-12-10T00:00:00.000Z',
    by: 'restart-server.ps1',
    reason: 'night-agent',
    version: '7.0.0',
    clientBuild: 'x',
    node: '24.20.0',
  });
  fs.rmSync(dir, { recursive: true, force: true });
});

test('restart ledger appends JSON lines', () => {
  const dir = mkdtempSync(path.join(tmpdir(), 'vabes-restart-ledger-'));
  const file = path.join(dir, 'board-restarts.jsonl');
  appendBoardRestartEntry(file, { at: '2026-11-14T00:00:00.000Z', by: 'start', reason: 'boot', version: '7.2.1', clientBuild: 'abc', node: '24.20.0' });
  const rows = readBoardRestartEntries(file);
  assert.equal(rows.length, 1);
  assert.equal(rows[0].node, '24.20.0');
  fs.rmSync(dir, { recursive: true, force: true });
});