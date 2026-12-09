import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

test('capture binds to capture button not annotate pick button', () => {
  const workspace = fs.readFileSync(new URL('../chat-capture-workspace.js', import.meta.url), 'utf8');
  assert.match(workspace, /data-chats-browser-capture/);
  assert.doesNotMatch(workspace, /dataset\.captureReady/);
  const browser = fs.readFileSync(new URL('../chats-browser-ui.js', import.meta.url), 'utf8');
  assert.doesNotMatch(browser, /captureReady/);
});