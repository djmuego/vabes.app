import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, unlinkSync } from 'node:fs';
import { resolve } from 'node:path';
import { readContract, createPackage, packagedHandler, requestAsset, cueFixture, inventory, writeJson, sha, out, pins, tick } from './contract.mjs';

const contract = readContract(), installInventory = inventory(contract), results = [];
writeJson('inventory.json', installInventory);
after(() => writeJson('results.json', { task: 'SOUND-RELEASE-CONTRACT-1120', pins, browserRun: false, liveChecks: false,
  cases: results, sourceParity: installInventory.sourceTasks.map(task => ({ file: task.file, state: task.state })),
  remaining: installInventory.dependencies }));
function record(name, detail) { results.push({ name, passed: true, ...detail }); }
async function accepted(f, response = { ok: true, reply: 'Accepted' }) {
  const index = f.pending.length, send = f.send('Fixture message'); await tick();
  assert.equal(f.pending.length, index + 1); f.pending[index].resolve(response); await send;
}

test('accepted artifact and exact four-module embedded closure remain pinned', () => {
  assert.equal(sha(contract.htmlBytes), pins.html);
  assert.equal(contract.modules.length, 4);
  assert.equal(sha(contract.script), '7f9af1428baa90b816344fed33569f67ac9234533022f64c498416936a2eefd7');
  assert.ok(contract.html.includes('getSettings:()=>globalThis.VabesDashboard?.status'));
  record('accepted-artifact-and-closure', { htmlSha256: pins.html, bundleSha256: sha(contract.script), moduleCount: 4 });
});

test('package all three exact cue URLs with approved bytes, MIME and WAV format', async () => {
  const directory = createPackage(contract), handler = await packagedHandler(contract);
  const cues = contract.cues.map(cue => {
    const { handled, response } = requestAsset(handler, resolve(directory, 'app'), cue.url);
    assert.equal(handled, true); assert.equal(response.code, 200); assert.equal(response.headers['content-type'], 'audio/wav');
    assert.equal(response.headers['cache-control'], 'no-store'); assert.equal(response.body.length, cue.bytes);
    assert.equal(sha(response.body), cue.sha256); assert.equal(sha(readFileSync(resolve(directory, cue.packagePath))), cue.sha256);
    assert.equal(cue.wave.sampleRate, 48000); assert.equal(cue.wave.channels, 1); assert.equal(cue.wave.bits, 16); assert.ok(cue.wave.peak > 0);
    return { url: cue.url, packagePath: cue.packagePath, status: response.code, mime: response.headers['content-type'], bytes: response.body.length, sha256: sha(response.body), wave: cue.wave };
  });
  record('three-packaged-cue-routes', { cues });
});

test('query retains exact allowlist; case, foreign names and writes do not serve cue bytes', async () => {
  const directory = createPackage(contract, resolve(out, 'allowlist-package')), handler = await packagedHandler(contract), cue = contract.cues[0];
  const query = requestAsset(handler, resolve(directory, 'app'), cue.url + '?v=pinned');
  assert.equal(query.response.code, 200); assert.equal(sha(query.response.body), cue.sha256);
  for (const url of [cue.url.toUpperCase(), '/brand/agents/chat-sounds-1119/foreign.wav', '/brand/../secret.wav']) {
    assert.equal(requestAsset(handler, resolve(directory, 'app'), url).handled, false);
  }
  assert.equal(requestAsset(handler, resolve(directory, 'app'), cue.url, 'POST').response.code, 405);
  record('allowlist-and-method-boundary', { query: 200, post: 405, wrongCaseAndUnlisted: 'not-handled' });
});

test('missing packaged asset is 404 and a corrupted source cannot enter a package', async () => {
  const directory = createPackage(contract, resolve(out, 'missing-package')), handler = await packagedHandler(contract), cue = contract.cues[2];
  unlinkSync(resolve(directory, cue.packagePath));
  const missing = requestAsset(handler, resolve(directory, 'app'), cue.url);
  assert.equal(missing.handled, true); assert.equal(missing.response.code, 404);
  const corrupted = Buffer.from(cue.body); corrupted[corrupted.length - 1] ^= 1;
  assert.throws(() => createPackage({ ...contract, cues: [{ ...cue, body: corrupted }] }, resolve(out, 'corrupt-package')), /checksum refused/);
  record('missing-and-corrupt-negative-controls', { missing: 404, corrupt: 'refused-before-cue-write' });
});

test('actual accepted submit is silent pending; explicit confirmation sounds once; persisted retry stays silent', async () => {
  const f = await cueFixture(contract);
  try {
    f.stable('persisted-id'); const send = f.send('Original'); await tick();
    assert.equal(f.pending.length, 1); assert.deepEqual(f.roles(), []);
    assert.equal(await f.send('Busy retry'), false); assert.equal(f.pending.length, 1);
    f.pending[0].resolve({ ok: true, reply: 'Accepted' }); await send;
    assert.deepEqual(f.roles(), ['message-sent']); f.finish();
    await accepted(f); assert.deepEqual(f.roles(), ['message-sent']);
    f.stable(null); await accepted(f, { ok: false }); await accepted(f, null); await accepted(f, { reply: 'Unconfirmed' });
    assert.deepEqual(f.roles(), ['message-sent']); assert.equal(f.loads.length, 3);
    record('confirmed-send-dedupe', { cues: f.roles(), busyRetryRequests: 1, failedNullAmbiguousQuiet: true, loadedUrls: f.loads });
  } finally { f.close(); }
});

test('confirmed reply after dialog switch retains original accepted message cue', async () => {
  const f = await cueFixture(contract);
  try {
    const send = f.send('Original dialog'); await tick(); f.changedDialog();
    assert.deepEqual(f.roles(), []); f.pending[0].resolve({ ok: true, reply: 'Accepted' }); await send;
    assert.deepEqual(f.roles(), ['message-sent']); assert.equal(f.pending[0].body.chatId, 'accepted-package-chat');
    record('late-original-dialog-confirmation', { cues: f.roles(), capturedChatId: f.pending[0].body.chatId });
  } finally { f.close(); }
});

test('actual native readiness is one cue per explicit session; retries and stopped callbacks stay quiet', async () => {
  const f = await cueFixture(contract);
  try {
    const mic = f.mic(); mic.start(); assert.deepEqual(f.roles(), []);
    let rec = f.recognitions.at(-1); rec.onstart(); rec.onstart(); assert.deepEqual(f.roles(), ['mic-ready']); f.finish();
    rec.onend(); f.timers.at(-1)(); rec = f.recognitions.at(-1); rec.onstart(); assert.equal(f.starts.length, 1);
    const stale = rec.onstart; mic.stop(); stale(); assert.equal(f.starts.length, 1);
    mic.start(); f.recognitions.at(-1).onstart(); assert.deepEqual(f.roles(), ['mic-ready', 'mic-ready']);
    record('native-ready-session-dedupe', { cues: f.roles(), explicitSessions: 2, optimisticAndStaleQuiet: true });
  } finally { f.close(); }
});

test('actual local microphone waits for running capture and accepted nonempty STT session', async () => {
  const f = await cueFixture(contract, { localMic: true });
  try {
    f.mic().start(); assert.deepEqual(f.roles(), []);
    f.releaseMedia(); await tick(); assert.deepEqual(f.roles(), []);
    f.acceptMic(); await tick(); assert.deepEqual(f.roles(), ['mic-ready']);
    record('local-ready-after-ack', { cues: f.roles(), preAckQuiet: true });
  } finally { f.close(); }
});

test('muted confirmed send and mic IDs are consumed, then only a future action sounds', async () => {
  const f = await cueFixture(contract);
  try {
    f.mute(true); f.stable('muted-id'); await accepted(f);
    const mic = f.mic(); mic.start(); const rec = f.recognitions.at(-1); rec.onstart(); assert.deepEqual(f.roles(), []);
    f.mute(false); await accepted(f); rec.onstart(); assert.deepEqual(f.roles(), []);
    f.stable('future-id'); await accepted(f); assert.deepEqual(f.roles(), ['message-sent']);
    assert.equal(f.settings.volume, 0.4);
    record('mute-consumes-source-ids', { cues: f.roles(), savedVolume: f.settings.volume });
  } finally { f.close(); }
});

test('unprepared audio is quiet and a later trusted preparation cannot replay consumed IDs', async () => {
  const f = await cueFixture(contract, { prepared: false });
  try {
    f.stable('before-gesture'); await accepted(f); assert.deepEqual(f.roles(), []); assert.equal(f.loads.length, 0);
    assert.equal(await f.prepare(), true); await accepted(f); assert.deepEqual(f.roles(), []);
    f.stable('after-gesture'); await accepted(f); assert.deepEqual(f.roles(), ['message-sent']);
    record('gesture-and-no-historical-replay', { cues: f.roles(), preGestureLoads: 0 });
  } finally { f.close(); }
});

test('installer inventory records three app-relative destinations and source rebuild gates without asserting installation', () => {
  assert.equal(installInventory.runtimeAssets.length, 3);
  assert.ok(installInventory.runtimeAssets.every(asset => asset.packagePath.startsWith('app/brand/agents/chat-sounds-1119/')));
  assert.equal(installInventory.bundle.externalSoundModuleFetchesRequired, false);
  assert.ok(installInventory.sourceTasks.every(task => task.hookChecks.every(check => check.acceptedPresent)));
  assert.equal(installInventory.state, 'offline-package-contract-only'); assert.equal(installInventory.liveChecksPerformed, false);
  record('installer-and-source-inventory', { state: installInventory.state, sourceReconciliation: installInventory.sourceTasks.map(task => ({ file: task.file, state: task.state })) });
});
