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
const buildScript = path.join(root, 'tools/build-live-speech-volume.mjs');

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

test('owl-chat production path delegates to applyLiveVolumeFromEvent on runtime', () => {
  const owlChat = fs.readFileSync(owlChatPath, 'utf8');
  assert.match(owlChat, /applyLiveVolumeFromEvent/);
  assert.match(owlChat, /vabes-audio-setting/);
});

test('deliberate mutation: runtime bundle must not omit bindVabesAudioSettingListener', () => {
  const api = loadRuntimeExports();
  assert.equal(typeof api.bindVabesAudioSettingListener, 'function');
  const broken = { ...api };
  delete broken.bindVabesAudioSettingListener;
  assert.notEqual(Object.keys(broken).length, EXPECTED_EXPORTS.length);
});
