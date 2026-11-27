import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const html = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const sliceStart = html.indexOf("const CHAT_MESSAGE_VOICE_LS_KEY='chat.message.voiceProvider'");
assert.ok(sliceStart >= 0, 'voice provider block');
const sliceEnd = html.indexOf('let CHAT_MESSAGE_RETURN=null', sliceStart);
assert.ok(sliceEnd > sliceStart, 'voice provider block end');
const production = html.slice(sliceStart, sliceEnd);

function runVoiceUi(source, { D = {} } = {}) {
  const storage = new Map();
  const localStorage = {
    getItem: (k) => (storage.has(k) ? storage.get(k) : null),
    setItem: (k, v) => storage.set(k, String(v)),
  };
  const ctx = {
    D,
    localStorage,
    ls(k, d) {
      try {
        const v = localStorage.getItem('tb6.' + k);
        return v == null ? d : v;
      } catch {
        return d;
      }
    },
    lsSet(k, v) {
      try {
        localStorage.setItem('tb6.' + k, v);
      } catch {}
    },
  };
  vm.createContext(ctx);
  vm.runInContext(production, ctx);
  return {
  ...ctx,
    storage,
    key: (v) => 'tb6.' + 'chat.message.voiceProvider',
    seed(provider) {
      localStorage.setItem('tb6.chat.message.voiceProvider', provider);
    },
  };
}

test('resolve and defaults: eight UI cases from RPV2 probe', () => {
  const ready = runVoiceUi(production, { D: { voiceLocal: { tts: 'ready' } } });
  assert.equal(ready.resolveChatMessageVoiceProviderForUi(), 'local');

  const unconfigured = runVoiceUi(production, { D: { voiceLocal: { tts: 'unconfigured' } } });
  assert.equal(unconfigured.resolveChatMessageVoiceProviderForUi(), 'off');

  const noStatus = runVoiceUi(production, { D: {} });
  assert.equal(noStatus.resolveChatMessageVoiceProviderForUi(), 'off');

  const storedLocalOff = runVoiceUi(production, { D: { voiceLocal: { tts: 'unconfigured' } } });
  storedLocalOff.seed('local');
  assert.equal(storedLocalOff.readChatMessageVoiceProviderStored(), 'local');
  assert.equal(storedLocalOff.resolveChatMessageVoiceProviderForUi(), 'off');
  assert.equal(storedLocalOff.storage.get(storedLocalOff.key()), 'local');

  const storedEl = runVoiceUi(production, { D: { voiceLocal: { tts: 'unconfigured' } } });
  storedEl.seed('elevenlabs');
  assert.equal(storedEl.resolveChatMessageVoiceProviderForUi(), 'elevenlabs');

  const junk = runVoiceUi(production, { D: { voiceLocal: { tts: 'ready' } } });
  junk.seed('junk');
  assert.equal(junk.resolveChatMessageVoiceProviderForUi(), 'local');

  const badWrite = runVoiceUi(production);
  badWrite.writeChatMessageVoiceProviderStored('x');
  assert.equal(badWrite.storage.has('tb6.chat.message.voiceProvider'), false);

  const offStored = runVoiceUi(production, { D: { voiceLocal: { tts: 'ready' } } });
  offStored.seed('off');
  assert.equal(offStored.resolveChatMessageVoiceProviderForUi(), 'off');
});

test('breakage: default must be off when Piper is not ready', () => {
  const mutated = production.replace(
    "function defaultChatMessageVoiceProvider(){return chatMessageVoiceLocalReady()?'local':'off';}",
    "function defaultChatMessageVoiceProvider(){return 'local';}",
  );
  const ui = runVoiceUi(mutated, { D: { voiceLocal: { tts: 'unconfigured' } } });
  assert.equal(ui.resolveChatMessageVoiceProviderForUi(), 'off');
});

test('breakage: page must not default to elevenlabs', () => {
  const mutated = production.replace(
    "function defaultChatMessageVoiceProvider(){return chatMessageVoiceLocalReady()?'local':'off';}",
    "function defaultChatMessageVoiceProvider(){return 'elevenlabs';}",
  );
  const ui = runVoiceUi(mutated, { D: { voiceLocal: { tts: 'ready' } } });
  assert.equal(ui.resolveChatMessageVoiceProviderForUi(), 'local');
});

test('GROK-PIPER: pagehide stops speech; no visibilitychange stop', () => {
  assert.match(html, /window\.addEventListener\('pagehide',stopChatMessageSpeech\)/);
  assert.doesNotMatch(
    html,
    /visibilitychange[\s\S]{0,120}stopChatMessageSpeech/,
    'hidden tab must not stop message audio',
  );
});