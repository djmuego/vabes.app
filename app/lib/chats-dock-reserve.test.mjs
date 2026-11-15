import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const indexPath = path.join(import.meta.dirname, '..', 'index.html');

function readIndex() {
  return fs.readFileSync(indexPath, 'utf8');
}

function collectChatsShellRules(html) {
  const rules = [];
  const re = /body(?:\.[^{]+)?\.dashboard-sec-chats\s+\.shell\s*\{[^}]+\}/g;
  for (const match of html.matchAll(re)) rules.push(match[0]);
  return rules;
}

function assertNoChatsShellDockSubtract(rules) {
  for (const rule of rules) {
    if (/-\s*44px/.test(rule)) {
      throw new Error(`unexpected dock subtract: ${rule}`);
    }
  }
}

test('chats section reserves dock once via page padding only', () => {
  const html = readIndex();
  const shellRules = collectChatsShellRules(html);
  assert.ok(shellRules.length >= 1, 'expected at least one chats .shell rule');
  assertNoChatsShellDockSubtract(shellRules);
  assert.match(
    html,
    /body\.dashboard-sec-chats\s+#s-chats\.page--chats-vsc\{[^}]*padding-bottom:\s*\d+px!important/,
  );
});

test('mutation: chats shell must not subtract 44px for dock', () => {
  const html = readIndex();
  const bad = html.replace(
    'body.dashboard-sec-chats .shell{min-height:calc(100dvh - var(--top-h));height:calc(100dvh - var(--top-h));flex:1;min-height:0}',
    'body.dashboard-sec-chats .shell{min-height:calc(100dvh - var(--top-h) - 44px);height:calc(100dvh - var(--top-h) - 44px);flex:1;min-height:0}',
  );
  const rules = collectChatsShellRules(bad);
  assert.ok(rules.some((rule) => /-\s*44px/.test(rule)));
  assert.throws(() => assertNoChatsShellDockSubtract(rules));
});