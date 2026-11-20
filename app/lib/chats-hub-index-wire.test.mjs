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
  const planStart = html.indexOf('<!-- VABES_PROJECT_PLAN_LAUNCH_START -->');
  const planEnd = html.indexOf('<!-- VABES_PROJECT_PLAN_LAUNCH_END -->');
  assert.ok(planStart >= 0 && planEnd > planStart, 'project plan launch embed markers');
  const planBlock = html.slice(planStart, planEnd);
  assert.match(planBlock, /renderPlanningChatsComposeDock,/);
  assert.match(planBlock, /function renderPlanningMessageBlockHTML/);
});

test('chat history actions use the same prefixed storage key as the visible messages', () => {
  const activeKey = "'tb6.'+planningThreadMessagesKey(key,threadId)";
  assert.match(html, /function ls\(k,d\)\{try\{const v=localStorage\.getItem\('tb6\.'\+k\)/);
  assert.match(html, new RegExp('startNewChat\\?\\.\\(\\{[^}]*activeKey:' + activeKey.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
  assert.match(html, new RegExp('openChatHistory\\(\\{[^}]*activeKey:' + activeKey.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
});

test('workspace keeps the selected project while the first dashboard status loads', () => {
  const start = html.indexOf('function chatsWorkspaceProjectKey(');
  const end = html.indexOf('function setChatsHubProjectKey(', start);
  assert.ok(start >= 0 && end > start);
  const resolve = saved => new Function('chatsHubProjectKey', html.slice(start, end) + '\nreturn chatsWorkspaceProjectKey;')(() => saved);
  const roster = [{ key: 'vabes' }, { key: 'redhub' }];
  assert.equal(resolve('redhub')([]), 'redhub');
  assert.equal(resolve('redhub')(roster), 'redhub');
  assert.equal(resolve('removed')(roster), 'vabes');
  assert.equal(resolve('')([{ key: 'luna' }]), 'luna');
});
