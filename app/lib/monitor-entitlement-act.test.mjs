import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import vm from 'node:vm';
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
const monitorPath = path.join(here, '..', 'monitor.mjs');

function loadMonitorAct() {
  const source = fs.readFileSync(monitorPath, 'utf8');
  const actStart = source.indexOf('function act(body)');
  const actEnd = source.indexOf('\n}\n\n\n// ---------- ответы владельца', actStart);
  assert.ok(actStart >= 0 && actEnd > actStart);
  const observeCalls = [];
  const ctx = {
    applyMonitorActEntitlementObserve,
    licenseObserveAction: (action) => observeCalls.push(action),
    cfg: { lanes: [], apps: [] },
    projectRegistry: {
      create: () => ({}),
      createCycle: () => ({}),
      status: () => ({}),
      update: () => ({}),
      remove: () => ({}),
      importCycle: () => ({}),
      removeCycle: () => ({}),
    },
    projectMutation: (r) => r,
    pickProjectFolder: () => {},
    cancelProjectFolder: () => {},
    updateProjectPriority: () => {},
    openPath: () => {},
    latestIterLog: () => '',
    runSync: () => {},
    psHidden: () => {},
    EXPORT: '',
    LT: '',
    LOGS: '',
    PULT: '',
    findPult: () => null,
    spawn: () => ({ unref() {} }),
    saveReport: () => '',
    saveCompactReport: () => '',
    saveArchive: () => '',
    addJournal: () => '',
    answerDecision: () => '',
    setCap: () => [],
    resetCap: () => [],
    setAgentLimits: () => [],
    dedupeLane: () => '',
    attentionSettings: { publicStatus: () => ({}), configure: () => [] },
    tgStatus: () => ({}),
    telegram: {
      configure: () => [],
      verify: async () => ({}),
      sendReport: async () => ({}),
    },
    tgOpen: () => [],
    tgSend: async () => {},
    telegramBot: { ensurePolling: async () => ({ ok: true }) },
    readJson: () => null,
    createOwlDataBackup: () => ({ fileCount: 0, at: '' }),
    lastOwlBackupMeta: () => null,
    OWLDIR: '',
    restartGate: {
      requestRestart: () => [],
      validateShutdown: () => ({ ok: false }),
      consumeShutdown: () => {},
    },
    scheduleMonitorShutdown: () => {},
    control: () => [],
    fs: { existsSync: () => false },
    path: { join: (...p) => p.join('/'), basename: (p) => p },
    Math,
    Number,
    String,
    Intl: {
      DateTimeFormat: () => ({ resolvedOptions: () => ({ timeZone: 'UTC' }) }),
    },
    act: undefined,
  };
  vm.createContext(ctx);
  vm.runInContext(`${source.slice(actStart, actEnd + 2)}; act = act;`, ctx);
  return { act: ctx.act, observeCalls };
}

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

for (const [bodyAction, licenseAction] of Object.entries(MONITOR_ACT_LICENSE_ACTIONS)) {
  test(`monitor act journals ${licenseAction} for ${bodyAction}`, () => {
    const { act, observeCalls } = loadMonitorAct();
    observeCalls.length = 0;
    act({ action: bodyAction });
    assert.deepEqual(observeCalls, [licenseAction]);
  });
}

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

test('monitor chat route spreads buildMonitorChatApiEntitlementDeps', () => {
  const src = fs.readFileSync(path.join(here, '..', 'monitor.mjs'), 'utf8');
  assert.match(src, /\.\.\.buildMonitorChatApiEntitlementDeps\(licenseObserveAction\)/);
  assert.doesNotMatch(src, /beforeEntitlementAction:\s*createChatApiBeforeEntitlementAction/);
});