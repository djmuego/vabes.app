import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  MONITOR_ACT_LICENSE_ACTIONS,
  applyMonitorActEntitlementObserve,
  buildMonitorChatApiEntitlementDeps,
  createChatApiBeforeEntitlementAction,
  licenseObserveBeforeMonitorAct,
} from './monitor-entitlement-act.mjs';
import { fakeChatExecutor, handleChatSend } from './monitor-chat-api.mjs';
import { createLicenseObserveRuntime } from './license/license-observe.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));

function observeJournalFor(bodyAction, licenseAction) {
  const owlDir = fs.mkdtempSync(path.join(os.tmpdir(), 'vabes-act-'));
  const repoRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'vabes-act-r-'));
  const journal = [];
  const rt = createLicenseObserveRuntime({
    owlDir,
    repoRoot,
    deviceFingerprintHash: null,
    deviceKeyThumbprint: null,
    countProjects: () => 5,
    appendJournal: (t) => journal.push(t),
  });
  const settings = { license: { enforcement: 'observe' } };
  licenseObserveBeforeMonitorAct(bodyAction, (action) => {
    rt.beforeEntitlementAction(action, settings);
  });
  fs.rmSync(owlDir, { recursive: true, force: true });
  fs.rmSync(repoRoot, { recursive: true, force: true });
  return { journal, licenseAction };
}

for (const [bodyAction, licenseAction] of Object.entries(MONITOR_ACT_LICENSE_ACTIONS)) {
  test(`licenseObserveBeforeMonitorAct journals ${licenseAction} for ${bodyAction}`, () => {
    const { journal } = observeJournalFor(bodyAction, licenseAction);
    assert.equal(journal.length, 1);
    assert.match(journal[0], new RegExp(licenseAction.replace('.', '\\.')));
  });
}

for (const [bodyAction, licenseAction] of Object.entries(MONITOR_ACT_LICENSE_ACTIONS)) {
  test(`applyMonitorActEntitlementObserve journals ${licenseAction} for ${bodyAction}`, () => {
    const calls = [];
    applyMonitorActEntitlementObserve({ action: bodyAction }, (action) => calls.push(action));
    assert.deepEqual(calls, [licenseAction]);
  });
}

test('applyMonitorActEntitlementObserve is a no-op when license observer is missing', () => {
  for (const bodyAction of Object.keys(MONITOR_ACT_LICENSE_ACTIONS)) {
    assert.doesNotThrow(() => applyMonitorActEntitlementObserve({ action: bodyAction }, () => {}));
  }
});

test('monitor act delegates observe only through applyMonitorActEntitlementObserve', () => {
  const src = fs.readFileSync(path.join(here, '..', 'monitor.mjs'), 'utf8');
  assert.match(src, /applyMonitorActEntitlementObserve\(body, licenseObserveAction\)/);
  assert.doesNotMatch(src, /case 'project-create':[^\n]*licenseObserveBeforeMonitorAct/);
  assert.doesNotMatch(src, /case 'project-cycle-create':[^\n]*licenseObserveBeforeMonitorAct/);
});

test('createChatApiBeforeEntitlementAction forwards architect.send to licenseObserveAction once', () => {
  const calls = [];
  const hook = createChatApiBeforeEntitlementAction((action, extra) => {
    calls.push({ action, extra });
  });
  hook('architect.send');
  assert.equal(calls.length, 1);
  assert.equal(calls[0].action, 'architect.send');
  hook();
  assert.equal(calls.length, 2);
  assert.equal(calls[1].action, 'architect.send');
});

test('buildMonitorChatApiEntitlementDeps journals architect.send on chat send', async () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'vabes-act-chat-'));
  const dispatch = path.join(root, '.dispatch');
  fs.mkdirSync(path.join(dispatch, 'chats'), { recursive: true });
  const projects = { demo: { name: 'Demo', statusFile: path.join(dispatch, 'status.json') } };
  const calls = [];
  const deps = buildMonitorChatApiEntitlementDeps((action, extra) => {
    calls.push({ action, extra });
  });
  await handleChatSend(
    { project: 'demo', thread: 'architect', text: 'ping', intent: 'question' },
    projects,
    { executor: fakeChatExecutor, ...deps },
  );
  assert.equal(calls.length, 1);
  assert.equal(calls[0].action, 'architect.send');
  fs.rmSync(root, { recursive: true, force: true });
});

test('noop observer in buildMonitorChatApiEntitlementDeps skips architect.send journal', async () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'vabes-act-chat-noop-'));
  const dispatch = path.join(root, '.dispatch');
  fs.mkdirSync(path.join(dispatch, 'chats'), { recursive: true });
  const projects = { demo: { name: 'Demo', statusFile: path.join(dispatch, 'status.json') } };
  const calls = [];
  const deps = buildMonitorChatApiEntitlementDeps(() => {});
  await handleChatSend(
    { project: 'demo', thread: 'architect', text: 'ping', intent: 'question' },
    projects,
    { executor: fakeChatExecutor, ...deps, onUser: () => calls.push('user') },
  );
  assert.equal(calls.length, 1);
  fs.rmSync(root, { recursive: true, force: true });
});

test('monitor chat route spreads buildMonitorChatApiEntitlementDeps', () => {
  const src = fs.readFileSync(path.join(here, '..', 'monitor.mjs'), 'utf8');
  assert.match(src, /\.\.\.buildMonitorChatApiEntitlementDeps\(licenseObserveAction\)/);
  assert.doesNotMatch(src, /beforeEntitlementAction:\s*createChatApiBeforeEntitlementAction/);
});