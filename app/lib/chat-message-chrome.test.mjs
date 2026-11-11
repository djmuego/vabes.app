import test from 'node:test';
import assert from 'node:assert/strict';
import { chatMessageToolbarLabels, renderChatMessageToolbarHTML } from './chat-message-chrome.mjs';

const esc = (value) => String(value).replace(/[&<>"']/g, (char) => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
})[char]);

test('forward action is explicit and restricted to forwardable message contexts', () => {
  const forwarded = renderChatMessageToolbarHTML(esc, 'ru', {
    msgId: 'reply-1', at: 1_700_000_000_000, forwardable: true,
  });
  const ordinary = renderChatMessageToolbarHTML(esc, 'ru', {
    msgId: 'reply-2', at: 1_700_000_000_000,
  });
  assert.match(forwarded, /data-chat-act="forward"/);
  assert.match(forwarded, /Переслать в очередь архитектора проекта/);
  assert.doesNotMatch(ordinary, /data-chat-act="forward"/);
  assert.equal(chatMessageToolbarLabels('en').forward, 'Forward to project architect queue');
});

test('assistant reply has only copy, listen and overflow on its face', () => {
  const html = renderChatMessageToolbarHTML(esc, 'ru', {
    msgId: 'reply-3', at: 1_700_000_000_000, ratable: true, feedback: 'up', forwardable: true, editable: true,
  });
  const visible = html.slice(html.indexOf('class="vabes-chat-msg-tools"'), html.indexOf('data-chat-more-menu'));
  assert.deepEqual([...visible.matchAll(/data-chat-act="([^"]+)"/g)].map(match => match[1]), ['copy', 'listen', 'more']);
  assert.match(html, /data-chat-more-menu popover="auto"/);
  assert.match(html, /data-chat-act="up"[^>]+aria-pressed="true"/);
  assert.match(html, /data-chat-act="down"[^>]+aria-pressed="false"/);
  assert.match(html, /data-chat-act="forward"/);
  assert.match(html, /data-chat-act="edit"/);
});
