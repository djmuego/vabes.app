import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  MONITOR_ACT_LICENSE_ACTIONS,
  createChatApiBeforeEntitlementAction,
  licenseObserveBeforeMonitorAct,
} from './monitor-entitlement-act.mjs';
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

test('monitor.mjs calls licenseObserveBeforeMonitorAct for every wired body action', () => {
  const src = fs.readFileSync(path.join(here, '..', 'monitor.mjs'), 'utf8');
  for (const bodyAction of Object.keys(MONITOR_ACT_LICENSE_ACTIONS)) {
    assert.match(src, new RegExp(`licenseObserveBeforeMonitorAct\\('${bodyAction.replace(/-/g, '\\-')}'`));
  }
  assert.doesNotMatch(src, /case 'project-create': licenseObserveAction\('project\.create'\)/);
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

test('monitor chat wiring helper matches handleChatApi deps', () => {
  const src = fs.readFileSync(path.join(here, '..', 'monitor.mjs'), 'utf8');
  assert.match(src, /createChatApiBeforeEntitlementAction\(licenseObserveAction\)/);
});