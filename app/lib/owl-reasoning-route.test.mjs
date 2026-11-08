import test from 'node:test';
import assert from 'node:assert/strict';
import {
  normalizeReasoningSettings,
  resolveSubscriptionReasoningChannel,
  reasoningSubscriptionReady,
} from './owl-reasoning-route.mjs';

test('normalizeReasoningSettings defaults to MCP connector + Cursor channel', () => {
  const r = normalizeReasoningSettings({});
  assert.equal(r.mode, 'mcp-connector');
  assert.equal(r.channel, 'cursor');
  assert.equal(r.enabled.codex, true);
  assert.equal(r.enabled.claude, true);
});

test('resolveSubscriptionReasoningChannel: owl chat uses settings channel', () => {
  const ch = resolveSubscriptionReasoningChannel({
    reasoning: { mode: 'subscription', channel: 'codex' },
  });
  assert.equal(ch, 'codex');
});

test('resolveSubscriptionReasoningChannel: local mode → no CLI', () => {
  assert.equal(resolveSubscriptionReasoningChannel({ reasoning: { mode: 'local' } }), null);
});

test('reasoningSubscriptionReady uses probe for active channel', () => {
  const r = normalizeReasoningSettings({ mode: 'subscription', channel: 'cursor' });
  assert.equal(reasoningSubscriptionReady(r, { cursor: { ok: true } }), true);
  assert.equal(reasoningSubscriptionReady(r, { cursor: { ok: false } }), false);
});
