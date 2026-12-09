import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildDiagnosticsPayload,
  buildDiagnosticsReportText,
  reduceDiagnosticsStatus,
  scrubHomePaths,
} from './monitor-diagnostics.mjs';
import { maskArchitectCliSecrets } from './architect-cli-errors.mjs';

test('status reducer maps Codex limit to warnings', () => {
  const status = reduceDiagnosticsStatus({
    providers: {
      codex: { available: false, blockedUntil: '2026-11-17T06:15:00.000Z' },
    },
  });
  assert.equal(status.state, 'warn');
  assert.match(status.reasons.join(' '), /codex.*limit/i);
});

test('report masks secrets and scrubs home paths', () => {
  const home = 'C:\\Users\\owner';
  const payload = buildDiagnosticsPayload({
    now: '2026-11-15T00:00:00.000Z',
    runtime: { version: '7.3.2', clientBuild: 'abc', node: '24.20.0', startedAt: null, uptime: 1, pid: 1 },
    providers: {},
    architectCalls: [{ detail: 'sk-live-1234567890abcdef token=supersecret' }],
  });
  const text = buildDiagnosticsReportText(payload);
  assert.doesNotMatch(text, /supersecret/);
  const scrubbed = scrubHomePaths(`${home}\\project\\vabes`, home);
  assert.match(scrubbed, /^~\\/);
  assert.equal(maskArchitectCliSecrets('sk-live-1234567890abcdef'), '[SECRET]');
});

test('missing gate and ledger fields show нет данных, not invented values', () => {
  const payload = buildDiagnosticsPayload({ providers: {}, mcp: { enabled: false, servers: [] } });
  assert.equal(payload.tests.label ?? payload.tests.lastGate, payload.tests.lastGate === null ? 'нет данных' : payload.tests.lastGate);
  assert.equal(payload.account.reason, 'нет данных');
  assert.equal(payload.disk.label, 'нет данных');
});