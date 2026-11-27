import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const html = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');

test('index wires call barge-in mode and draggable lobby', () => {
  assert.match(html, /bargeIn:\(\)=>/);
  assert.match(html, /ensureChatsCallLobbyWire/);
  assert.match(html, /bindCallLobbyInteractions/);
  assert.match(html, /settingChatsCallBargeVoice/);
  assert.match(html, /Можно перебить|You can interrupt/);
});