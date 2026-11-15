import test from 'node:test';
import assert from 'node:assert/strict';
import { setArchitectChannelJournalPathForTests, appendArchitectChannelJournal } from './architect-channel-journal.mjs';
import { buildMonitorDiagnostics, handleDiagnosticsApi } from './monitor-diagnostics-api.mjs';

function mockRes() {
  let code = 200;
  let body = '';
  return {
    headersSent: false,
    writeHead(c) {
      code = c;
      this.headersSent = true;
    },
    end(chunk) {
      if (chunk) body += chunk;
    },
    get status() {
      return code;
    },
    get text() {
      return body;
    },
  };
}
import path from 'node:path';
import fs from 'node:fs';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';

test('diagnostics route payload masks journal secrets', () => {
  const dir = mkdtempSync(path.join(tmpdir(), 'vabes-diag-'));
  const log = path.join(dir, 'architect-channel.log');
  setArchitectChannelJournalPathForTests(log);
  appendArchitectChannelJournal({
    channel: 'codex',
    ok: false,
    class: 'limit',
    detail: 'failure sk-live-1234567890abcdef',
  });
  const payload = buildMonitorDiagnostics({
    statusSnapshot: () => ({
      version: '7.3.2',
      clientBuild: 'abc',
      node: '24.20.0',
      started: Date.now() - 1000,
      now: new Date().toISOString(),
      owl: { providers: { codex: { available: false, blockedUntil: '2026-11-17T06:15:00.000Z' } } },
      mcp: { enabled: true, servers: [] },
      diagnostics: { loopLag: { maxMs: 12, worstHourMs: 40 } },
      machine: { disk: { drive: 'D:', freeGb: 14.2, usedPercent: 72 } },
    }),
    loopLag: { snapshot: () => ({ maxMs: 12 }) },
    restartLedgerPath: path.join(dir, 'missing-restarts.jsonl'),
  });
  assert.equal(payload.status.state, 'warn');
  assert.match(JSON.stringify(payload.architectCalls), /limit/);
  assert.doesNotMatch(JSON.stringify(payload.architectCalls), /sk-live/);
  setArchitectChannelJournalPathForTests(null);
  fs.rmSync(dir, { recursive: true, force: true });
});

test('handleDiagnosticsApi 403 without token', () => {
  const res = mockRes();
  const handled = handleDiagnosticsApi(
    { method: 'GET', url: '/api/diagnostics', headers: {} },
    res,
    {
      authorize: () => ({ ok: false, status: 403, body: 'forbidden' }),
    },
  );
  assert.equal(handled, true);
  assert.equal(res.status, 403);
  assert.equal(res.text, 'forbidden');
});