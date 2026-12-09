import test from 'node:test';
import assert from 'node:assert/strict';
import {
  normalizeReasoningSettings,
  reasoningPrefersMcpPrimary,
  resolveSubscriptionReasoningChannel,
  reasoningSubscriptionReady,
} from './owl-reasoning-route.mjs';

test('normalizeReasoningSettings defaults to auto + Claude channel', () => {
  const r = normalizeReasoningSettings({});
  assert.equal(r.mode, 'auto');
  assert.equal(r.channel, 'claude');
  assert.equal(r.enabled.codex, true);
  assert.equal(r.enabled.claude, true);
});

test('auto mode prefers CLI route; mcp-connector mode prefers MCP when primary', () => {
  assert.equal(reasoningPrefersMcpPrimary({ mode: 'auto' }), false);
  assert.equal(reasoningPrefersMcpPrimary({ mode: 'subscription' }), false);
  assert.equal(reasoningPrefersMcpPrimary({ mode: 'mcp-connector' }), true);
});

test('resolveSubscriptionReasoningChannel: auto mode uses settings channel', () => {
  const ch = resolveSubscriptionReasoningChannel({
    reasoning: { mode: 'auto', channel: 'cursor' },
  });
  assert.equal(ch, 'cursor');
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
