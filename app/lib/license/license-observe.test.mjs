import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createHash, generateKeyPairSync } from 'node:crypto';
import {
  createLicenseObserveRuntime,
  effectiveLicenseActive,
  normalizeLicenseEnforcement,
} from './license-observe.mjs';
import { createLicenseStore } from './license-store.mjs';
import { signEntitlementCompact } from './test-signing.mjs';
import { fakeChatExecutor, handleChatSend } from '../monitor-chat-api.mjs';
import {
  buildMonitorChatApiEntitlementDeps,
  createChatApiBeforeEntitlementAction,
  licenseObserveBeforeMonitorAct,
} from '../monitor-entitlement-act.mjs';
import { createOwlBrain } from '../../owl-brain.mjs';
import { setPlanningArchitectCliSpawnForTests } from '../planning-architect-cli.mjs';
import { fileURLToPath } from 'node:url';

const licenseHere = path.dirname(fileURLToPath(import.meta.url));

function thumb(key) {
  return `sha256:${createHash('sha256').update(key.export({ format: 'der', type: 'spki' })).digest('hex')}`;
}

test('enforcement normalize and licenseActive item 8', () => {
  assert.equal(normalizeLicenseEnforcement('off'), 'off');
  assert.equal(normalizeLicenseEnforcement('observe'), 'observe');
  assert.equal(normalizeLicenseEnforcement('enforce'), 'observe');
  assert.equal(effectiveLicenseActive({ licenseActive: true, license: { enforcement: 'off' } }), true);
  assert.equal(effectiveLicenseActive({ licenseActive: true, license: { enforcement: 'enforce' } }, { VABES_DEV_LICENSE: '0' }), false);
  assert.equal(effectiveLicenseActive({ licenseActive: true, license: { enforcement: 'enforce' } }, { VABES_DEV_LICENSE: '1' }), true);
  assert.equal(effectiveLicenseActive({ licenseActive: true, license: { enforcement: 'observe' } }), true);
});

test('observe mode logs and still allows denied gate', () => {
  const pair = generateKeyPairSync('ed25519');
  const now = Math.floor(Date.now() / 1000);
  const payload = {
    iss: 'webmoon',
    prd: 'vabes',
    edition: 'basic',
    basis: 'purchase',
    caps: { projects_max: 1, agents_max: 5, archive_days: 7, features: [] },
    iat: now,
    trial_until: now + 86_400,
    offline_until: now + 2_000_000,
    updates_until: now + 2_000_000,
    refresh_after: now + 3600,
    dfp: 'sha256:aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa',
    dkt: thumb(pair.publicKey),
  };
  const compact = signEntitlementCompact(payload, pair.privateKey, 'dev-local');
  const owlDir = fs.mkdtempSync(path.join(os.tmpdir(), 'vabes-lic-observe-'));
  const repoRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'vabes-lic-repo-'));
  fs.mkdirSync(path.join(repoRoot, '.tmp', 'license-dev'), { recursive: true });
  fs.writeFileSync(path.join(repoRoot, '.tmp', 'license-dev', 'public.pem'), pair.publicKey.export({ type: 'spki', format: 'pem' }));
  fs.writeFileSync(path.join(repoRoot, '.tmp', 'license-dev', 'kid.txt'), 'dev-local\n');
  fs.mkdirSync(path.join(owlDir, 'license'), { recursive: true });
  fs.writeFileSync(path.join(owlDir, 'license', 'entitlement.jwt'), JSON.stringify({ compact }));

  const journal = [];
  const rt = createLicenseObserveRuntime({
    owlDir,
    repoRoot,
    env: { VABES_DEV_LICENSE: '1' },
    deviceFingerprintHash: payload.dfp,
    deviceKeyThumbprint: payload.dkt,
    countProjects: () => 1,
    appendJournal: (t) => journal.push(t),
  });
  const settings = { license: { enforcement: 'observe' } };
  const out = rt.beforeEntitlementAction('project.create', settings);
  assert.equal(out.allowed, true);
  assert.equal(journal.length, 1);
  assert.match(journal[0], /было бы запрещено/);
  assert.match(journal[0], /project\.create/);
  fs.rmSync(owlDir, { recursive: true, force: true });
  fs.rmSync(repoRoot, { recursive: true, force: true });
});

test('off mode skips journal even with token on disk', () => {
  const pair = generateKeyPairSync('ed25519');
  const now = Math.floor(Date.now() / 1000);
  const payload = {
    iss: 'webmoon',
    prd: 'vabes',
    edition: 'basic',
    basis: 'purchase',
    caps: { projects_max: 99, agents_max: 5, archive_days: 7, features: [] },
    iat: now,
    trial_until: now + 86_400,
    offline_until: now + 2_000_000,
    updates_until: now + 2_000_000,
    refresh_after: now + 3600,
    dfp: 'sha256:bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb',
    dkt: thumb(pair.publicKey),
  };
  const compact = signEntitlementCompact(payload, pair.privateKey, 'dev-local');
  const owlDir = fs.mkdtempSync(path.join(os.tmpdir(), 'vabes-lic-off-'));
  const repoRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'vabes-lic-r2-'));
  fs.mkdirSync(path.join(owlDir, 'license'), { recursive: true });
  fs.writeFileSync(path.join(owlDir, 'license', 'entitlement.jwt'), JSON.stringify({ compact }));
  const journal = [];
  const store = createLicenseStore(owlDir);
  let loadCalls = 0;
  const origLoad = store.load.bind(store);
  store.load = () => {
    loadCalls += 1;
    return origLoad();
  };
  const rt = createLicenseObserveRuntime({
    owlDir,
    repoRoot,
    store,
    appendJournal: (t) => journal.push(t),
    countProjects: () => 99,
  });
  const out = rt.beforeEntitlementAction('project.create', { license: { enforcement: 'off' } });
  assert.equal(out.allowed, true);
  assert.equal(out.mode, 'off');
  assert.equal(journal.length, 0);
  assert.equal(loadCalls, 0);
  fs.rmSync(owlDir, { recursive: true, force: true });
  fs.rmSync(repoRoot, { recursive: true, force: true });
});

test('token without device binding does not report full', () => {
  const pair = generateKeyPairSync('ed25519');
  const now = Math.floor(Date.now() / 1000);
  const payload = {
    iss: 'webmoon',
    prd: 'vabes',
    edition: 'basic',
    basis: 'purchase',
    caps: { projects_max: 3, agents_max: 5, archive_days: 7, features: [] },
    iat: now,
    trial_until: now + 86_400,
    offline_until: now + 2_000_000,
    updates_until: now + 2_000_000,
    refresh_after: now + 3600,
    dfp: 'sha256:cccccccccccccccccccccccccccccccccccccccccccccccccccccccccccccccc',
    dkt: thumb(pair.publicKey),
  };
  const compact = signEntitlementCompact(payload, pair.privateKey, 'dev-local');
  const owlDir = fs.mkdtempSync(path.join(os.tmpdir(), 'vabes-lic-nodev-'));
  const repoRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'vabes-lic-nodev-r-'));
  fs.mkdirSync(path.join(repoRoot, '.tmp', 'license-dev'), { recursive: true });
  fs.writeFileSync(path.join(repoRoot, '.tmp', 'license-dev', 'public.pem'), pair.publicKey.export({ type: 'spki', format: 'pem' }));
  fs.writeFileSync(path.join(repoRoot, '.tmp', 'license-dev', 'kid.txt'), 'dev-local\n');
  fs.mkdirSync(path.join(owlDir, 'license'), { recursive: true });
  fs.writeFileSync(path.join(owlDir, 'license', 'entitlement.jwt'), JSON.stringify({ compact }));
  const rt = createLicenseObserveRuntime({
    owlDir,
    repoRoot,
    env: { VABES_DEV_LICENSE: '1' },
    countProjects: () => 0,
  });
  assert.notEqual(rt.resolveRow().mode, 'full');
  assert.equal(rt.resolveRow().state, 'error');
  fs.rmSync(owlDir, { recursive: true, force: true });
  fs.rmSync(repoRoot, { recursive: true, force: true });
});

test('monitor entitlement act dispatcher journals project.create on observe', async () => {
  const pair = generateKeyPairSync('ed25519');
  const now = Math.floor(Date.now() / 1000);
  const dfp = 'sha256:dddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddd';
  const payload = {
    iss: 'webmoon',
    prd: 'vabes',
    edition: 'basic',
    basis: 'purchase',
    caps: { projects_max: 1, agents_max: 5, archive_days: 7, features: [] },
    iat: now,
    trial_until: now + 86_400,
    offline_until: now + 2_000_000,
    updates_until: now + 2_000_000,
    refresh_after: now + 3600,
    dfp,
    dkt: thumb(pair.publicKey),
  };
  const compact = signEntitlementCompact(payload, pair.privateKey, 'dev-local');
  const owlDir = fs.mkdtempSync(path.join(os.tmpdir(), 'vabes-lic-act-'));
  const repoRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'vabes-lic-act-r-'));
  fs.mkdirSync(path.join(repoRoot, '.tmp', 'license-dev'), { recursive: true });
  fs.writeFileSync(path.join(repoRoot, '.tmp', 'license-dev', 'public.pem'), pair.publicKey.export({ type: 'spki', format: 'pem' }));
  fs.writeFileSync(path.join(repoRoot, '.tmp', 'license-dev', 'kid.txt'), 'dev-local\n');
  fs.mkdirSync(path.join(owlDir, 'license'), { recursive: true });
  fs.writeFileSync(path.join(owlDir, 'license', 'entitlement.jwt'), JSON.stringify({ compact }));
  const journal = [];
  const rt = createLicenseObserveRuntime({
    owlDir,
    repoRoot,
    env: { VABES_DEV_LICENSE: '1' },
    deviceFingerprintHash: dfp,
    deviceKeyThumbprint: payload.dkt,
    countProjects: () => 2,
    appendJournal: (t) => journal.push(t),
  });
  const settings = { license: { enforcement: 'observe' } };
  licenseObserveBeforeMonitorAct('project-create', (action) => {
    rt.beforeEntitlementAction(action, settings);
  });
  assert.equal(journal.length, 1);
  assert.match(journal[0], /было бы запрещено/);
  fs.rmSync(owlDir, { recursive: true, force: true });
  fs.rmSync(repoRoot, { recursive: true, force: true });
});

test('architect.send observe writes one journal line via monitor chat wiring', async () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'vabes-lic-arch-'));
  const dispatch = path.join(root, '.dispatch');
  fs.mkdirSync(path.join(dispatch, 'chats'), { recursive: true });
  const projects = { demo: { name: 'Demo', statusFile: path.join(dispatch, 'status.json') } };
  const journal = [];
  const owlDir = fs.mkdtempSync(path.join(os.tmpdir(), 'vabes-lic-arch-o-'));
  const repoRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'vabes-lic-arch-r-'));
  const rt = createLicenseObserveRuntime({
    owlDir,
    repoRoot,
    countProjects: () => 0,
    appendJournal: (t) => journal.push(t),
  });
  const settings = { license: { enforcement: 'observe' } };
  const licenseObserveAction = (action, extra) => {
    rt.beforeEntitlementAction(action, settings, extra);
  };
  await handleChatSend(
    { project: 'demo', thread: 'architect', text: 'ping', intent: 'question' },
    projects,
    {
      executor: fakeChatExecutor,
      ...buildMonitorChatApiEntitlementDeps(licenseObserveAction),
    },
  );
  assert.equal(journal.length, 1);
  assert.match(journal[0], /architect\.send/);
  fs.rmSync(root, { recursive: true, force: true });
  fs.rmSync(owlDir, { recursive: true, force: true });
  fs.rmSync(repoRoot, { recursive: true, force: true });
});

test('owl-brain does not call architect.send observe (chat api owns the hook)', async () => {
  const owlDir = fs.mkdtempSync(path.join(os.tmpdir(), 'vabes-lic-owl-'));
  const repo = path.join(owlDir, 'repos', 'vabes');
  fs.mkdirSync(repo, { recursive: true });
  fs.writeFileSync(
    path.join(owlDir, 'owl.json'),
    JSON.stringify({
      licenseActive: true,
      planning: { architectChannel: 'codex' },
      reasoning: {
        channel: 'codex',
        enabled: { cursor: true, codex: true, claude: true, gemini: false, deepseek: false },
      },
    }),
  );
  let calls = 0;
  setPlanningArchitectCliSpawnForTests((cmd, args) => {
    if (cmd === 'where.exe') return { status: 0, stdout: 'C:\\bin\\codex.exe', stderr: '' };
    if (args?.[0] === '--version') return { status: 0, stdout: '1', stderr: '' };
    return { status: 0, stdout: 'codex reply', stderr: '' };
  });
  try {
    const brain = createOwlBrain({
      dir: owlDir,
      env: {},
      getStatus: () => ({ lanes: [], projects: [] }),
      projects: () => [{ key: 'vabes', name: 'Vabes' }],
      projectFolders: () => [{ key: 'vabes', folder: repo }],
      forward: () => null,
      readCommands: () => [],
      beforeEntitlementAction: () => { calls += 1; },
    });
    const out = await brain.handle({
      op: 'chat',
      context: 'planning',
      architectProvider: 'codex',
      text: 'ping',
      project: 'vabes',
      lang: 'ru',
    });
    assert.equal(out.data.ok, true);
    assert.equal(calls, 0);
  } finally {
    setPlanningArchitectCliSpawnForTests(null);
    fs.rmSync(owlDir, { recursive: true, force: true });
  }
});