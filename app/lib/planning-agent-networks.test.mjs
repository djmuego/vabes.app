import test from 'node:test';
import assert from 'node:assert/strict';
import {
  normalizeThreadChannels,
  newCustomAgentThreadId,
  nextAgentSessionNumber,
  customAgentDefaultNickname,
  renderAgentNetworkStripHTML,
  renderViaNetworkBadgeHTML,
  trimPlanningMessagesForStore,
} from './planning-agent-networks.mjs';

const esc = (s) => String(s ?? '');

test('normalizeThreadChannels accepts several CLI backends', () => {
  assert.deepEqual(normalizeThreadChannels(['cursor', 'codex', 'claude'], 'codex'), ['cursor', 'codex', 'claude']);
  assert.deepEqual(normalizeThreadChannels('codex, claude', 'codex'), ['codex', 'claude']);
});

test('multi-network strip marks multi class', () => {
  const html = renderAgentNetworkStripHTML(esc, 'ru', ['cursor', 'codex', 'claude']);
  assert.match(html, /ppl-agent-network-strip--multi/);
  assert.match(html, /data-planning-network-id="cursor"/);
});

test('via badge shows network label', () => {
  const html = renderViaNetworkBadgeHTML(esc, 'en', 'claude');
  assert.match(html, /data-via-network="claude"/);
  assert.match(html, /Claude Code/);
});

test('messages persist until compact flag', () => {
  const fat = Array.from({ length: 300 }, (_, i) => ({ id: i, text: 'x' }));
  assert.equal(trimPlanningMessagesForStore(fat).length, 300);
  assert.equal(trimPlanningMessagesForStore(fat, { compact: true }).length, 200);
});

test('custom agent id format', () => {
  const id = newCustomAgentThreadId();
  assert.match(id, /^agent-[a-z0-9]+-[a-z0-9]+$/);
});

test('nextAgentSessionNumber increments per project meta', () => {
  assert.equal(nextAgentSessionNumber([]), 1);
  assert.equal(nextAgentSessionNumber([{ id: 'agent-abcd12-xy', sessionNo: 2 }]), 3);
  assert.equal(customAgentDefaultNickname({ role: 'review', sessionNo: 4, language: 'en' }), '#4 review');
});
