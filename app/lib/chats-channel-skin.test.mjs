import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CHATS_CHANNEL_SKINS,
  chatsChannelSkinLabel,
  normalizeChatsChannelId,
} from './chats-channel-skin.mjs';

test('normalizeChatsChannelId falls back to cursor', () => {
  assert.equal(normalizeChatsChannelId('codex'), 'codex');
  assert.equal(normalizeChatsChannelId('gemini'), 'cursor');
});

test('each CLI channel has distinct accent', () => {
  const accents = Object.values(CHATS_CHANNEL_SKINS).map((s) => s.accent);
  assert.equal(new Set(accents).size, 3);
  assert.match(chatsChannelSkinLabel('claude', 'ru'), /Claude/);
});
