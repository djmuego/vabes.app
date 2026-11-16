import test from 'node:test';
import assert from 'node:assert/strict';
import { conversationApiEnabled } from './monitor-conversation-api.mjs';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..');

test('chat.serviceV2 default off in owl-brain normalization', () => {
  const src = fs.readFileSync(path.join(root, 'app', 'owl-brain.mjs'), 'utf8');
  assert.match(src, /serviceV2:\s*raw\.chat\?\.serviceV2\s*===\s*true/);
  assert.equal(conversationApiEnabled({}), false);
  assert.equal(conversationApiEnabled({ chat: {} }), false);
});

test('index submit path keeps legacy guard before v2 branch', () => {
  const html = fs.readFileSync(path.join(root, 'app', 'index.html'), 'utf8');
  assert.match(html, /function chatServiceV2Enabled\(\)/);
  const idx = html.indexOf('async function submitProjectPlanningMessage(');
  const head = html.slice(idx, idx + 900);
  assert.match(head, /if\(D\?\.owl\?\.settings\?\.chat\?\.serviceV2===true\)/);
});