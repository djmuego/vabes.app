#!/usr/bin/env node
/**
 * Owner-present smoke for architect CLIs after updates.
 * Tests use injected adapter only — never call this in CI without --fake.
 */
import { parseArgs } from 'node:util';
import { performance } from 'node:perf_hooks';
import { runProviderAdapter } from '../app/lib/conversation/providers/adapter.mjs';

const { values, positionals } = parseArgs({
  options: {
    provider: { type: 'string', default: 'claude' },
    mode: { type: 'string', default: 'advice' },
    fake: { type: 'boolean', default: false },
    help: { type: 'boolean', short: 'h', default: false },
  },
  allowPositionals: true,
});

if (values.help) {
  console.log('Usage: architect-smoke.mjs --provider <claude|codex|cursor> --mode advice|work [--fake]');
  process.exit(0);
}

const prompt = positionals[0] || 'Reply with OK';
const t0 = performance.now();
let firstEventAt = null;
let firstTextAt = null;
let toolCount = 0;

const deps = values.fake
  ? {
    async runSpawnStream(input) {
      input.onActivity?.();
      input.onStdout?.('{"type":"system","subtype":"init","session_id":"00000000-0000-4000-8000-00000000f001","apiKeySource":"none"}\n');
      input.onStdout?.('{"type":"assistant","text":"OK"}\n');
      input.onStdout?.('{"type":"result","result":"OK","is_error":false,"session_id":"00000000-0000-4000-8000-00000000f001"}\n');
      return { exitCode: 0, signal: null, stderrTail: '', killed: null };
    },
  }
  : undefined;

if (!values.fake) {
  console.error('Real CLI smoke is owner-present only. Re-run with --fake for automated checks.');
  process.exit(2);
}

const out = await runProviderAdapter({
  provider: values.provider,
  mode: values.mode,
  cwd: process.cwd(),
  prompt,
  binding: {},
  deps,
  onEvent: (evt) => {
    if (!firstEventAt) firstEventAt = performance.now();
    if (evt.type === 'delta' && evt.text && !firstTextAt) firstTextAt = performance.now();
    if (evt.type === 'tool') toolCount += 1;
  },
});

const total = performance.now() - t0;
const bindingId = out.binding?.sessionId || out.binding?.threadId || out.binding?.chatId || '';

console.log(JSON.stringify({
  ok: out.ok,
  provider: values.provider,
  mode: values.mode,
  msFirstEvent: firstEventAt ? Math.round(firstEventAt - t0) : null,
  msFirstText: firstTextAt ? Math.round(firstTextAt - t0) : null,
  msTotal: Math.round(total),
  toolCount,
  bindingId,
  text: out.text,
}, null, 2));

process.exit(out.ok ? 0 : 1);