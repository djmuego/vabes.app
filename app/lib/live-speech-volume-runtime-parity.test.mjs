import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { execFileSync } from 'node:child_process';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const runtimePath = path.join(root, 'app/live-speech-volume-runtime.js');
const owlChatPath = path.join(root, 'app/owl-chat.js');
const indexPath = path.join(root, 'app/index.html');
const buildScript = path.join(root, 'tools/build-live-speech-volume.mjs');
const bindTestPath = path.join(root, 'app/lib/live-speech-volume-owl-chat-bind.mjs');

const EXPECTED_EXPORTS = [
  'clampUnitVolume',
  'resolveLiveVolumeFromEvent',
  'applyLiveSpeechVolume',
  'shouldSilenceLiveSpeech',
  'buildAudioSettingDetail',
  'shouldApplyPolledSoundVolume',
  'applyChatLiveVolumeFromDetail',
  'applyLiveVolumeFromEvent',
  'bindVabesAudioSettingListener',
  'wireOwlChatLiveVolumeListener',
];

function loadRuntimeExports() {
  const code = fs.readFileSync(runtimePath, 'utf8');
  const context = { globalThis: {} };
  vm.runInNewContext(code, context);
  return context.globalThis.VabesLiveSpeechVolume;
}

test('build-live-speech-volume regenerates runtime with production listener exports', () => {
  execFileSync(process.execPath, [buildScript], { cwd: root, stdio: 'pipe' });
  const api = loadRuntimeExports();
  assert.ok(api, 'VabesLiveSpeechVolume must exist');
  for (const name of EXPECTED_EXPORTS) {
    assert.equal(typeof api[name], 'function', `missing export ${name}`);
  }
});

test('owl-chat production path uses wireOwlChatLiveVolumeListener only', async () => {
  const { assertOwlChatLiveVolumeSource } = await import(
    pathToFileURL(bindTestPath).href
  );
  const owlChat = fs.readFileSync(owlChatPath, 'utf8');
  assert.doesNotThrow(() => assertOwlChatLiveVolumeSource(owlChat));
  assert.match(owlChat, /wireLiveVolumeListener/);
});

test('index.html embed includes the generated live-speech-volume runtime verbatim', () => {
  const runtime = fs.readFileSync(runtimePath, 'utf8').trim();
  const html = fs.readFileSync(indexPath, 'utf8');
  assert.ok(
    html.includes(runtime),
    'embedded owl assets must contain app/live-speech-volume-runtime.js unchanged',
  );
  const embeddedOwlChatMarker =
    'function wireLiveVolumeListener(){const L=liveVol();if(!L?.wireOwlChatLiveVolumeListener)return;';
  assert.ok(
    html.includes(embeddedOwlChatMarker),
    'embedded owl-chat must use wireLiveVolumeListener production bind',
  );
});

test('deliberate mutation: runtime bundle must not omit bindVabesAudioSettingListener', () => {
  const api = loadRuntimeExports();
  assert.equal(typeof api.bindVabesAudioSettingListener, 'function');
  const broken = { ...api };
  delete broken.bindVabesAudioSettingListener;
  assert.notEqual(Object.keys(broken).length, EXPECTED_EXPORTS.length);
});
