import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { execFileSync } from 'node:child_process';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const runtimePath = path.join(root, 'app/voice-live-runtime.js');
const owlChatPath = path.join(root, 'app/owl-chat.js');
const indexPath = path.join(root, 'app/index.html');
const buildScript = path.join(root, 'tools/build-voice-live-runtime.mjs');
const bindTestPath = path.join(root, 'app/lib/voice-live-owl-chat-bind.mjs');

const EXPECTED_EXPORTS = [
  'createVoiceLiveController',
  'createOwlChatVoiceLiveBridge',
  'attachOwlChatVoiceLiveDocumentLifecycle',
  'VOICE_LIVE_STATES',
];

function loadRuntimeExports() {
  const code = fs.readFileSync(runtimePath, 'utf8');
  const context = { globalThis: {} };
  vm.runInNewContext(code, context);
  return context.globalThis.VabesVoiceLive;
}

test('build-voice-live-runtime regenerates runtime with production bridge exports', () => {
  execFileSync(process.execPath, [buildScript], { cwd: root, stdio: 'pipe' });
  const api = loadRuntimeExports();
  assert.ok(api, 'VabesVoiceLive must exist');
  for (const name of EXPECTED_EXPORTS) {
    assert.ok(name in api, `missing export ${name}`);
  }
  assert.equal(typeof api.createOwlChatVoiceLiveBridge, 'function');
});

test('owl-chat production path wires ensureLiveBridge and playback hooks', async () => {
  const { assertOwlChatVoiceLiveSource } = await import(
    pathToFileURL(bindTestPath).href
  );
  const owlChat = fs.readFileSync(owlChatPath, 'utf8');
  assert.doesNotThrow(() => assertOwlChatVoiceLiveSource(owlChat));
});

test('index.html embed includes generated voice-live runtime verbatim', () => {
  const runtime = fs.readFileSync(runtimePath, 'utf8').trim();
  const html = fs.readFileSync(indexPath, 'utf8');
  assert.ok(
    html.includes(runtime),
    'embedded owl assets must contain app/voice-live-runtime.js unchanged',
  );
  assert.match(html, /function ensureLiveBridge\(\)/);
  assert.match(html, /globalThis\.VabesVoiceLive/);
});

test('deliberate mutation: runtime bundle must export createOwlChatVoiceLiveBridge', () => {
  const api = loadRuntimeExports();
  assert.equal(typeof api.createOwlChatVoiceLiveBridge, 'function');
  const broken = { ...api };
  delete broken.createOwlChatVoiceLiveBridge;
  assert.notEqual(Object.keys(broken).length, EXPECTED_EXPORTS.length);
});
