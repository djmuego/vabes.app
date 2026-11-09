import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'url';

const html = fs.readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'index.html'), 'utf8');

test('index wires global chats hub section', () => {
  assert.match(html, /data-sec="chats"/);
  assert.match(html, /id="s-chats"/);
  assert.match(html, /VabesChatsHub/);
  assert.match(html, /function renderChatsPage/);
  assert.match(html, /'chats'/);
  assert.match(html, /data-chats-cli-channel/);
  assert.match(html, /data-chats-vsc/);
  assert.match(html, /chats-hub-terminal-dock/);
  assert.match(html, /data-chats-project-pick/);
  assert.match(html, /data-chats-terminal-slot/);
  const start = html.indexOf('<!-- VABES_CHATS_HUB_START -->');
  const end = html.indexOf('<!-- VABES_CHATS_HUB_END -->');
  assert.ok(start >= 0 && end > start, 'chats hub embed markers');
  const block = html.slice(start, end);
  assert.match(block, /const ORCHESTRATOR_THREAD_ID = /);
  assert.match(block, /function metaArchitectDisplayName/);
});
