import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { generate, readInputs, packagePin, sha, lf, root, out, hubBlock, dashboardBlock, runtimeBlock, submitBlock,
  cueFixture, fixtureContract, notificationRunner, tick } from './fixture.mjs';

const onePass = process.env.VABES_SOUND_PARITY_ONE_PASS === '1';
const generated = await generate({ onePass, scratchDir: onePass ? resolve(root, '.tmp/sound-source-generation-parity-1121') : out });
const { inputs, baseline, amended } = generated, cases = [];
const cueContract = fixtureContract(amended.html);
const record = (name, detail = {}) => cases.push({ name, passed: true, ...detail });
after(() => {
  const afterInputs = readInputs();
  assert.equal(sha(afterInputs.htmlBytes), sha(inputs.htmlBytes));
  for (let n = 0; n < inputs.overlays.length; n++) assert.equal(sha(afterInputs.overlays[n].bytes), sha(inputs.overlays[n].bytes));
  if (onePass) {
    writeFileSync(resolve(root, 'docs/audit-2026-11-11/evidence/sound-source-generation-parity-1120/one-pass.json'), JSON.stringify({
      packagePin, sourceRevision: inputs.build.sourceRevision, acceptedHtmlSha256: sha(inputs.htmlBytes),
      regeneratedHtmlSha256: sha(amended.html), generatorPasses: 1, packageEntriesVerifiedBeforeAndAfter: afterInputs.build.files.length,
      overlays: inputs.overlays.map(overlay => ({ path: overlay.path, sha256: sha(overlay.bytes) })), cases,
    }, null, 2) + '\n');
    return;
  }
  writeFileSync(resolve(root, 'docs/audit-2026-11-11/evidence/sound-source-generation-parity-1120/results.json'), JSON.stringify({
    task: 'SOUND-SOURCE-GENERATION-PARITY-1120', packageManifestSha256: packagePin, sourceRevision: inputs.build.sourceRevision,
    packageHtmlSha256: sha(inputs.htmlBytes), generatedBaselineSha256: sha(baseline.html), generatedAmendedSha256: sha(amended.html),
    sourceInputs: generated.sources, overlays: inputs.overlays.map(overlay => ({ path: overlay.path, sha256: sha(overlay.bytes) })),
    generatorsUnmodified: true, classicScriptsParsed: amended.scripts, idempotent: amended.html === generated.repeated.html,
    cases, packageInputsUnchanged: true, packageEntriesVerified: afterInputs.build.files.length, fullDashboardParity: false,
    generatorOwnerBlocker: 'Package dashboard800bec39 sound delta survives generation but source baseline2fe41b96 differs from accepted page baseline6b096d75. Owner must reconcile idle-walk/desktop-hero before full source/page equality; no wholesale block replacement.',
    liveActions: false, scratch: '.tmp/sound-source-generation-parity-1120',
  }, null, 2) + '\n');
});

test('pinned package already contains source overlays and real generators run in isolated source copy', { skip: onePass }, () => {
  assert.equal(inputs.overlays.length, 3); assert.equal(generated.sources.length + 1, 45);
  assert.ok(baseline.output.includes('Embedded the Vabes owl')); assert.ok(amended.output.includes('Embedded the Vabes owl'));
  assert.equal(generated.repeated.html, amended.html); assert.equal(amended.scripts, 9);
  record('real-generators-and-idempotence', { sourceFiles: generated.sources.length, classicScripts: amended.scripts });
});

test('negative control: generation without the package overlays loses readiness/publisher and restores legacy owner', { skip: onePass }, async () => {
  assert.equal(hubBlock(baseline.html).includes('options.onMicrophoneReady?.({ generation: epoch })'), false);
  assert.equal(dashboardBlock(baseline.html).includes("document.dispatchEvent(new CustomEvent('vabes-status-snapshot'"), false);
  assert.ok(dashboardBlock(baseline.html).includes("audio.play('success',{eventId})"));
  const f = await cueFixture(fixtureContract(baseline.html));
  try {
    f.mic().start(); assert.equal(typeof f.recognitions.at(-1).onstart, 'undefined'); assert.deepEqual(f.roles(), []);
    const status = notificationRunner(baseline.html, f); status(0);
    assert.throws(() => status(1), /Legacy ordinary audio/); assert.deepEqual(f.roles(), []);
    record('unamended-generation-negative', { micReady: false, publisher: false, legacySuccessRequested: true });
  } finally { f.close(); }
});

test('actual Hub generation with package overlays exactly reproduces released microphone source', () => {
  assert.equal(lf(hubBlock(amended.html)), lf(hubBlock(inputs.html)));
  const embedded = hubBlock(amended.html);
  for (const hook of ['current.onstart = null', 'options.onMicrophoneReady?.({ generation: epoch })', 'onstart = null', 'this.onstart?.()']) assert.ok(embedded.includes(hook));
  record('actual-hub-source-parity', { releasedHubSha256: sha(lf(hubBlock(amended.html))) });
});

test('confirmed-send/mount/runtime survive both generator replacements byte-for-byte', () => {
  assert.equal(submitBlock(amended.html), submitBlock(inputs.html));
  assert.equal(runtimeBlock(amended.html), runtimeBlock(inputs.html));
  assert.ok(submitBlock(amended.html).includes('if(r?.ok===true&&messageId)'));
  assert.equal(amended.html.split('globalThis.VabesChatSounds=globalThis.VabesChatEventSoundRuntime.mount({').length, 2);
  record('handwritten-source-retained', { submitSha256: sha(submitBlock(amended.html)), runtimeSha256: sha(runtimeBlock(amended.html)), mounts: 1 });
});

test('actual Owl generation matches patched package source while retaining explicit wider baseline blocker', () => {
  const source = readFileSync(resolve(generated.sourceDir, 'app/owl-dashboard.js'), 'utf8');
  assert.equal(lf(dashboardBlock(amended.html)), lf(source));
  assert.ok(source.includes('function decideOrdinaryRelease(now)'));
  assert.ok(source.includes("document.dispatchEvent(new CustomEvent('vabes-status-snapshot'"));
  assert.ok(source.includes('Object.freeze({update,decideOrdinaryRelease,'));
  assert.equal(dashboardBlock(amended.html).match(/  let lastOrdinaryCueAt=-Infinity;[\s\S]*?(?=  const passiveIncidents=)/)?.[0],
    dashboardBlock(inputs.html).match(/  let lastOrdinaryCueAt=-Infinity;[\s\S]*?(?=  const passiveIncidents=)/)?.[0]);
  assert.equal(source.includes("audio.play('success',{eventId})"), false);
  assert.notEqual(lf(dashboardBlock(amended.html)), lf(dashboardBlock(inputs.html)));
  assert.equal(inputs.build.parity.owlDashboard.fullSourceParity, false);
  record('owl-sound-hooks-retained', { generatedDashboardSha256: sha(lf(dashboardBlock(amended.html))),
    releasedDashboardSha256: sha(lf(dashboardBlock(inputs.html))), fullPageEqualityClaimed: false });
});

test('regenerated actual submit confirms one send and deduplicates repeated persisted response', async () => {
  const f = await cueFixture(cueContract);
  try {
    f.stable('regenerated-send'); let send = f.send('Generated source'); await tick(); assert.deepEqual(f.roles(), []);
    assert.equal(await f.send('Busy retry'), false);
    f.pending[0].resolve({ ok: true, reply: 'Accepted' }); await send;
    assert.deepEqual(f.roles(), ['message-sent']); f.finish();
    send = f.send('Same persisted action'); await tick(); f.pending[1].resolve({ ok: true, reply: 'Accepted' }); await send;
    assert.deepEqual(f.roles(), ['message-sent']);
    record('regenerated-confirmed-send-once', { cues: f.roles(), repeatedIdQuiet: true });
  } finally { f.close(); }
});

test('regenerated native microphone start is authoritative and duplicate/rearm callbacks stay quiet', async () => {
  const f = await cueFixture(cueContract);
  try {
    const mic = f.mic(); mic.start(); assert.deepEqual(f.roles(), []);
    let rec = f.recognitions.at(-1); rec.onstart(); rec.onstart(); assert.deepEqual(f.roles(), ['mic-ready']); f.finish();
    rec.onend(); f.timers.at(-1)(); rec = f.recognitions.at(-1); rec.onstart(); assert.deepEqual(f.roles(), ['mic-ready']);
    const stale = rec.onstart; mic.stop(); stale(); assert.deepEqual(f.roles(), ['mic-ready']);
    record('regenerated-native-ready-once', { cues: f.roles(), staleAndRearmQuiet: true });
  } finally { f.close(); }
});

test('regenerated local microphone waits for accepted session after running capture', async () => {
  const f = await cueFixture(cueContract, { localMic: true });
  try {
    f.mic().start(); f.releaseMedia(); await tick(); assert.deepEqual(f.roles(), []);
    f.acceptMic('regenerated-stt'); await tick(); assert.deepEqual(f.roles(), ['mic-ready']);
    record('regenerated-local-ready-once', { cues: f.roles(), preAcknowledgementQuiet: true });
  } finally { f.close(); }
});

test('regenerated notification publisher retains source deduplication and mute consumption', async () => {
  const f = await cueFixture(cueContract);
  try {
    const status = notificationRunner(amended.html, f);
    status(0); assert.deepEqual(f.roles(), []); status(1); assert.deepEqual(f.roles(), ['notification']); f.finish();
    status(1); assert.deepEqual(f.roles(), ['notification']);
    f.mute(true); status(2); f.mute(false); status(2); assert.deepEqual(f.roles(), ['notification']);
    status(3); assert.deepEqual(f.roles(), ['notification', 'notification']);
    record('regenerated-notification-once-and-mute', { cues: f.roles(), mutedCountNeverReplayed: true, legacyOwnerCalls: 0 });
  } finally { f.close(); }
});
