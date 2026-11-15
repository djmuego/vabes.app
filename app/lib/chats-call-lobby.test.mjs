import test from 'node:test';
import assert from 'node:assert/strict';
import { callLobbyStatusText, formatCallLobbyTimer } from './chats-call-lobby.mjs';
import { renderChatsCallLobbyHTML } from './chats-hub.mjs';

test('callLobbyStatusText handles mute and states', () => {
  assert.equal(callLobbyStatusText('ru', 'listening', true), 'Микрофон выкл.');
  assert.equal(callLobbyStatusText('en', 'speaking', false), 'Speaking');
  assert.equal(callLobbyStatusText('ru', 'mic-off', false), 'Микрофон выкл.');
});

test('formatCallLobbyTimer', () => {
  assert.equal(formatCallLobbyTimer(0), '00:00');
  assert.equal(formatCallLobbyTimer(125), '02:05');
});

test('renderChatsCallLobbyHTML exposes lobby controls', () => {
  const esc = (s) => String(s).replace(/&/g, '&amp;');
  const html = renderChatsCallLobbyHTML(esc, 'ru');
  assert.match(html, /data-chats-call-lobby/);
  assert.match(html, /class="chats-call-lobby__sphere" aria-hidden="true"/);
  assert.match(html, /class="chats-call-lobby__sphere-core"/);
  assert.match(html, /data-call-lobby-mute/);
  assert.match(html, /data-call-lobby-end/);
});
