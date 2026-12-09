import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

function toolbarFragment(source) {
  const start = source.indexOf('        <div class="chats-vsc-browser-tools">');
  const end = source.indexOf('        <div class="chats-browser-frames"', start);
  if (start < 0 || end < 0) throw new Error('toolbar bounds missing');
  return source.slice(start, end).replace(/\s+/g, ' ').trim();
}

test('embedded browser toolbar matches chats-hub source', () => {
  const hub = fs.readFileSync(new URL('../lib/chats-hub.mjs', import.meta.url), 'utf8');
  const index = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  const fromHub = toolbarFragment(hub);
  const fromIndex = toolbarFragment(index);
  assert.equal(fromIndex, fromHub);
  for (const marker of ['data-chats-browser-pick', 'data-chats-browser-capture', 'data-chats-browser-status', 'data-browser-bridge-hint']) {
    assert.match(fromIndex, new RegExp(marker));
  }
});