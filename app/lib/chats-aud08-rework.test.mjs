import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const LEGACY_BASE = '1e7ab83a0adea50602ddb43cd58f97e9513c8ca8';

function extractFunction(source, name) {
  let start = source.indexOf('function ' + name + '(');
  assert.notEqual(start, -1, 'missing function ' + name);
  if (source.slice(start - 6, start) === 'async ') start -= 6;
  const end = source.indexOf('\n}\n', start);
  assert.notEqual(end, -1, 'could not find end of function ' + name);
  return source.slice(start, end + 2);
}

function compileFunction(source, name, context = {}) {
  return vm.runInNewContext('(' + extractFunction(source, name) + ')', context);
}

test('chat.serviceV2 send call receives options on the enabled path', async () => {
  const html = fs.readFileSync(path.join(root, 'app', 'index.html'), 'utf8');
  const calls = [];
  const context = {
    D: { owl: { settings: { chat: { serviceV2: true } } } },
    globalThis: { VabesChatsConvPage: {} },
    ensureChatsConvScripts: async () => {},
    resolvePlanningProjectKey: (key) => key,
    planningMessagesThreadId: () => 'thread-1',
    submitProjectPlanningMessageConv: (...args) => {
      calls.push(args);
      return { accepted: true };
    },
  };
  const submit = compileFunction(html, 'submitProjectPlanningMessage', context);
  const bundle = { outbound: 'hello', display: 'hello' };
  const result = await submit('fixture-project', bundle, { projectOnly: true });

  assert.deepEqual(result, { accepted: true });
  assert.equal(calls.length, 1);
  assert.equal(calls[0][0], 'fixture-project');
  assert.equal(calls[0][1], bundle);
  assert.equal(JSON.stringify(calls[0][2]), '{"projectOnly":true}');
});

test('legacy chat message markup matches the 1e7ab83 renderer for fixture messages', () => {
  const currentSource = fs.readFileSync(path.join(root, 'app', 'lib', 'project-plan-launch.mjs'), 'utf8');
  const baselineSource = execFileSync(
    'git',
    ['-C', root, '--no-optional-locks', 'show', LEGACY_BASE + ':app/lib/project-plan-launch.mjs'],
    { encoding: 'utf8' },
  );
  const rendererContext = () => ({
    trProject: (language, ru, en) => (language === 'en' ? en : ru),
    renderViaNetworkBadgeHTML: (esc, _language, channel) => '<span>' + esc(channel) + '</span>',
    renderChatMessageToolbarHTML: (esc, _language, options) =>
      '<footer data-fixture-message="' + esc(options.msgId) + '"></footer>',
    PLANNING_DEFAULT_HERO_ID: 'default-hero',
  });
  const currentRender = compileFunction(currentSource, 'renderPlanningMessageBlockHTML', rendererContext());
  const baselineRender = compileFunction(baselineSource, 'renderPlanningMessageBlockHTML', rendererContext());
  const esc = (value) =>
    String(value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  const options = {
    companion: 'Vabes',
    projectKey: 'fixture-project',
    chatsVsc: true,
    threadHeroId: '01-vabes',
    activeChannels: ['cursor', 'claude'],
  };
  const fixtures = [
    { id: 'legacy-user', role: 'user', text: 'Hello <board>', at: 1700000000000 },
    {
      id: 'legacy-assistant',
      role: 'assistant',
      text: 'Reply & ready',
      at: 1700000001000,
      viaChannel: 'cursor',
      warning: 'fixture warning',
      forwardedId: 'AUD-08',
      feedback: 'up',
    },
    { id: 'legacy-system', role: 'system', text: 'Board notice', at: 1700000002000 },
  ];

  for (const [index, message] of fixtures.entries()) {
    assert.equal(
      currentRender(esc, 'en', message, index, options),
      baselineRender(esc, 'en', message, index, options),
      'legacy message ' + message.id + ' changed from the applied baseline',
    );
  }
});
