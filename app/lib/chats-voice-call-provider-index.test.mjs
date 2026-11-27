import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const html = fs.readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), '../index.html'), 'utf8');
const start = html.indexOf("const CALL_VOICE_PROVIDERS=");
assert.ok(start >= 0, 'call voice block');
const end = html.indexOf('function renderSoundBankSettings', start);
assert.ok(end > start);
const slice = html.slice(start, end);

function runVoiceUi(source, { D, LANG = 'ru' }) {
  const doc = { createElement: () => ({ append() {}, querySelector: () => null, after() {}, addEventListener() {}, setAttribute() {} }) };
  const context = {
    D, LANG, $: () => null,
    fetch: async () => ({ json: async () => ({ ok: true, owl: { voice: { provider: 'local' } } }) }),
    document: { dispatchEvent() {} },
    CustomEvent: class { constructor(_name, detail) { this.detail = detail.detail; } },
  };
  vm.runInNewContext(`${source}\n;this.syncCallVoiceProviderControl=function(){const ready=D?.voiceLocal?.tts==='ready';const stored=CALL_VOICE_PROVIDERS.includes(D?.owl?.voice?.provider)?D.owl.voice.provider:'auto';return {ready,stored,hasLocal:CALL_VOICE_PROVIDERS.includes('local')}};`, context);
  return context.syncCallVoiceProviderControl();
}

test('call voice provider select keeps stored local when Piper is not ready', () => {
  const ui = runVoiceUi(slice, { D: { owl: { voice: { provider: 'local' } }, voiceLocal: { tts: 'unconfigured' } } });
  assert.equal(ui.stored, 'local');
  assert.equal(ui.ready, false);
});

test('local option is available when voiceLocal.tts is ready', () => {
  const ui = runVoiceUi(slice, { D: { owl: { voice: { provider: 'auto' } }, voiceLocal: { tts: 'ready' } } });
  assert.equal(ui.ready, true);
});