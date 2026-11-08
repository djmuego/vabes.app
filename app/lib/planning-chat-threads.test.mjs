import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyAgentInstanceLabels,
  buildPlanningChatThreads,
  renderPlanningChatRailHTML,
  renderPlanningChatContextMenuHTML,
} from './planning-chat-threads.mjs';

const esc = (s) => String(s);

test('planning chat rail shows architect as active with avatar nick', () => {
  const threads = buildPlanningChatThreads({
    language: 'ru',
    lanes: [{ n: 57, letter: 'O', lane: 'Architect', power: 'on', state: 'working', role: 'architect' }],
    planningBusy: false,
    activeThreadId: 'architect',
  });
  const html = renderPlanningChatRailHTML(esc, 'ru', threads, 'architect');
  assert.match(html, /data-planning-chats/);
  assert.match(html, /ppl-planning-chat-item--on/);
  assert.match(html, /data-hero-id="01-vabes"/);
  assert.match(html, /Оркестратор/);
  assert.match(html, /ppl-planning-chat-item--orchestrator/);
});

test('duplicate hero threads get numbered labels with same heroId skin', () => {
  const threads = applyAgentInstanceLabels(
    [
      { id: 'a', heroId: '01-vabes', nickname: '' },
      { id: 'b', heroId: '01-vabes', nickname: '' },
    ],
    'ru',
  );
  assert.equal(threads[0].nickname, 'Vabes 1');
  assert.equal(threads[1].nickname, 'Vabes 2');
});

test('context menu lists pin rename archive delete', () => {
  const menu = renderPlanningChatContextMenuHTML(esc, 'ru');
  assert.match(menu, /data-chat-menu-act="pin"/);
  assert.match(menu, /data-chat-menu-act="rename"/);
  assert.match(menu, /data-chat-menu-act="archive"/);
  assert.match(menu, /data-chat-menu-act="delete"/);
});
