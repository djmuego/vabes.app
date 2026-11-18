import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { licenseObserveBeforeMonitorAct } from './monitor-entitlement-act.mjs';
import { createLicenseObserveRuntime } from './license/license-observe.mjs';
import { createLicenseStore } from './license/license-store.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));

test('monitor.mjs routes project-create through licenseObserveBeforeMonitorAct', () => {
  const src = fs.readFileSync(path.join(here, '..', 'monitor.mjs'), 'utf8');
  assert.match(src, /licenseObserveBeforeMonitorAct\('project-create'/);
  assert.doesNotMatch(src, /case 'project-create': licenseObserveAction\('project\.create'\)/);
});

test('licenseObserveBeforeMonitorAct hits observe journal for project.create', () => {
  const owlDir = fs.mkdtempSync(path.join(os.tmpdir(), 'vabes-act-'));
  const repoRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'vabes-act-r-'));
  const journal = [];
  const store = createLicenseStore(owlDir);
  const rt = createLicenseObserveRuntime({
    owlDir,
    repoRoot,
    store,
    deviceFingerprintHash: null,
    deviceKeyThumbprint: null,
    countProjects: () => 5,
    appendJournal: (t) => journal.push(t),
  });
  const observe = (action) => {
    rt.beforeEntitlementAction(action, { license: { enforcement: 'observe' } });
  };
  licenseObserveBeforeMonitorAct('project-create', observe);
  assert.equal(journal.length, 1);
  assert.match(journal[0], /project\.create/);
  licenseObserveBeforeMonitorAct('project-create', () => {});
  assert.equal(journal.length, 1);
  fs.rmSync(owlDir, { recursive: true, force: true });
  fs.rmSync(repoRoot, { recursive: true, force: true });
});