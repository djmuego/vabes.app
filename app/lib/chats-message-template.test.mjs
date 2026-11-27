import test from 'node:test';
import assert from 'node:assert/strict';
import { renderChatsMessageBlockHTML } from './chats-message-template.mjs';
import { renderChatMarkdown } from './chat-markdown.mjs';

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');

test('renderChatsMessageBlockHTML: full and incremental markup match for same message', () => {
  const m = { id: 'm1', role: 'assistant', text: '**hi**', at: 1_700_000_000_000 };
  const opts = {
    companion: 'Vabes',
    projectKey: 'demo',
    chatsVsc: true,
    threadHeroId: '01-vabes',
    activeChannels: ['cursor'],
    renderMarkdown: renderChatMarkdown,
  };
  const single = renderChatsMessageBlockHTML(esc, 'ru', m, 0, opts);
  const full = [m].map((row, i) => renderChatsMessageBlockHTML(esc, 'ru', row, i, opts)).join('');
  assert.equal(single, full);
  assert.match(single, /data-chat-msg-id="m1"/);
  assert.doesNotMatch(single, /<script/i);
});