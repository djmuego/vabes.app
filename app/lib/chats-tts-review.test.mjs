import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createChatsVoiceIntegration } from './chats-voice-integration.mjs';
import {
  patchMainChatsTtsBundler, patchMainChatsTtsIndex, patchMainChatsTtsController,
} from '../../tools/prepare-main-chats-tts-integration.mjs';

const root = fileURLToPath(new URL('../../', import.meta.url));
const read = relative => fs.readFileSync(path.join(root, relative), 'utf8');
function candidateController() {
  const source = patchMainChatsTtsController(read('app/lib/chats-voice-controller.mjs'));
  const context = { setTimeout, clearTimeout };
  vm.runInNewContext(source.replace(/^export /gm, '') + '\nglobalThis.make = createChatsVoiceController;', context);
  return context.make;
}

test('candidate controller cannot begin playback after onState synchronously stops the call', () => {
  const spoken = [];
  let controller;
  class Recognition { start() {} abort() {} }
  class Utterance { constructor(text) { this.text = text; } }
  controller = candidateController()({
    Recognition, Utterance,
    synthesis: { speak: value => spoken.push(value), cancel() {} },
    onTranscript() {},
    onState(state) { if (state === 'speaking') controller.stop(); },
  });
  try {
    controller.start(); controller.speak('Must be canceled by the state observer');
    assert.equal(controller.active, false);
    assert.equal(spoken.length, 0);
  } finally { controller.dispose(); }
});

test('candidate shared bundler compiles actual new modules with the complete existing embed', () => {
  let generated;
  const fakeFs = {
    readFileSync(filename) {
      const source = fs.readFileSync(filename, 'utf8');
      if (filename.endsWith('index.html')) return patchMainChatsTtsIndex(source);
      if (filename.endsWith('chats-voice-controller.mjs')) return patchMainChatsTtsController(source);
      return source;
    },
    writeFileSync(filename, source) { assert.ok(filename.endsWith('index.html')); generated = source; },
  };
  const builder = `${patchMainChatsTtsBundler(read('tools/build-chats-hub.mjs'))
    .replace(/^import .*\r?\n/gm, '')
    .replace(/^export /gm, '')
    .replace(/\bimport\.meta\.url\b/g, JSON.stringify(new URL('../../tools/build-chats-hub.mjs', import.meta.url).href))
    .replace(/\nif \(process\.argv\[1\][\s\S]*$/m, '')}\nembedChatsHub();`;
  vm.runInNewContext(builder, { fs: fakeFs, path, fileURLToPath, console: { log() {} } });
  let count = 0;
  for (const match of generated.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)) {
    const body = match[2].trim();
    if (!body || /\btype\s*=\s*["']module["']/i.test(match[1]) || /^\s*import\s/m.test(body)) continue;
    new vm.Script(body);
    count += 1;
  }
  assert.ok(count >= 6);
  const embed = generated.slice(generated.indexOf('<!-- VABES_CHATS_HUB_START -->'), generated.indexOf('<!-- VABES_CHATS_HUB_END -->'));
  const context = {};
  vm.runInNewContext(embed.match(/<script>([\s\S]*?)<\/script>/)[1], context);
  assert.equal(typeof context.VabesChatsHub.createChatsVoiceIntegration, 'function');
  assert.equal(typeof context.VabesChatsHub.createChatsVoiceController, 'function');
});

test('explicit replay takes over a browser-selected call without late microphone rearm or canceling the new utterance', async () => {
  const spoken = [], microphones = [];
  let cancelCount = 0;
  class Recognition { constructor() { microphones.push(this); } start() {} abort() {} }
  class BrowserUtterance { constructor(text) { this.text = text; } }
  const bridge = createChatsVoiceIntegration({
    getSettings: () => ({ voice: { provider: 'browser' }, eleven: { configured: true } }),
    synthesis: { speak: value => spoken.push(value), cancel() { cancelCount += 1; } },
    Utterance: BrowserUtterance,
  });
  const controller = candidateController()({
    Recognition, synthesis: bridge.synthesis, Utterance: bridge.Utterance, onTranscript() {}, bargeIn: 'off',
  });
  const tick = () => new Promise(resolve => setImmediate(resolve));
  try {
    controller.start(); controller.speak('Old call reply'); await tick();
    assert.equal(spoken.length, 1);
    const oldEnd = spoken[0].onend;
    controller.stop();
    const replay = bridge.speak('Explicit new replay'); await tick();
    assert.equal(spoken.length, 2);
    const cancellations = cancelCount;
    oldEnd(); await tick();
    assert.equal(cancelCount, cancellations);
    assert.equal(controller.active, false); assert.equal(microphones.length, 1);
    spoken[1].onend();
    assert.equal((await replay).status, 'completed');
    assert.equal(controller.active, false); assert.equal(microphones.length, 1);
  } finally { controller.dispose(); bridge.dispose(); }
});
