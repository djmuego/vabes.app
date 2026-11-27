import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { buildVoiceSettingsDocument } from './owl-voice-settings-wire.mjs';
import { chatsCallBargeInFromVoiceSetting } from './chats-call-lobby.mjs';
import { createChatsVoiceController } from './chats-voice-controller.mjs';

const html = fs.readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'index.html'), 'utf8');

function extractProductionSettingsChangeListener(source) {
  const needle = "document.addEventListener('change',event=>{if(event.target.id==='settingChatsCallBargeVoice')";
  const start = source.indexOf(needle);
  assert.ok(start >= 0, 'production settings change listener');
  const end = source.indexOf('});', start);
  assert.ok(end > start);
  return source.slice(start, end + 3);
}

test('voice barge setting persistence toggles saved mode and settings markup', () => {
  const storage = new Map();
  const ls = (key, fallback) => storage.get(`tb6.${key}`) ?? fallback;
  const lsSet = (key, value) => storage.set(`tb6.${key}`, value);
  const bargeInMode = () => chatsCallBargeInFromVoiceSetting(ls('chats.call.barge.voice', '1') !== '0');
  assert.equal(bargeInMode(), 'voice');
  lsSet('chats.call.barge.voice', '0');
  assert.equal(bargeInMode(), 'tap');
  const doc = buildVoiceSettingsDocument({
    lang: 'ru',
    owl: { gemini: { configured: true }, voice: { provider: 'auto' } },
    voiceBargeEnabled: ls('chats.call.barge.voice', '1') !== '0',
  });
  assert.doesNotMatch(doc.html, /settingChatsCallBargeVoice" checked/);
  lsSet('chats.call.barge.voice', '1');
  const docOn = buildVoiceSettingsDocument({
    lang: 'ru',
    owl: { gemini: { configured: true }, voice: { provider: 'auto' } },
    voiceBargeEnabled: true,
  });
  assert.match(docOn.html, /settingChatsCallBargeVoice[^>]*checked/);
  assert.equal(bargeInMode(), 'voice');
});

test('settings checkbox change persists tap mode for the live voice controller', () => {
  const productionListener = extractProductionSettingsChangeListener(html);
  const storage = new Map();
  const localStorage = {
    getItem: (key) => (storage.has(key) ? storage.get(key) : null),
    setItem: (key, value) => storage.set(key, value),
  };
  const ctx = {
    localStorage,
    DASH_RESOLUTION_LS_KEY: 'dashboard.resolution',
    DASH_RESOLUTION_VALUES: ['auto'],
    HEADER_SENSOR_LS: { all: 'header.sensors', cpu: 'header.sensor.cpu', ram: 'header.sensor.ram', disk: 'header.sensor.disk' },
    ls(k, d) {
      try {
        const v = localStorage.getItem(`tb6.${k}`);
        return v == null ? d : v;
      } catch {
        return d;
      }
    },
    lsSet(k, v) {
      try { localStorage.setItem(`tb6.${k}`, v); } catch {}
    },
    applyDashboardResolution() {},
    renderHeaderSystemSensors() {},
    syncChatsSidebarSensors() {},
    renderSettings() {},
    window: { VabesDashboard: { setMotion() {}, setBehavior() {}, setOpacity() {} } },
    document: {
      addEventListener(type, fn) {
        if (type === 'change') this._onChange = fn;
      },
    },
    chatsCallBargeInFromVoiceSetting,
    createChatsVoiceController,
    recognitions: [],
    spoken: [],
    Recognition: class {
      constructor() { ctx.recognitions.push(this); }
      start() {}
      abort() {}
    },
    Utterance: class { constructor(text) { this.text = text; } },
    synthesis: {
      speak(u) { ctx.spoken.push(u); },
      cancel() {},
    },
    CHATS_VOICE: null,
    getChatsVoiceController() {
      if (ctx.CHATS_VOICE) return ctx.CHATS_VOICE;
      ctx.CHATS_VOICE = ctx.createChatsVoiceController({
        Recognition: ctx.Recognition,
        Utterance: ctx.Utterance,
        synthesis: ctx.synthesis,
        document: { hidden: false, addEventListener() {}, removeEventListener() {} },
        bargeIn: () => ctx.chatsCallBargeInFromVoiceSetting(ctx.ls('chats.call.barge.voice', '1') !== '0'),
        onTranscript: async () => 'ok',
        bargeInOff: 'off',
      });
      return ctx.CHATS_VOICE;
    },
  };
  vm.createContext(ctx);
  vm.runInContext(productionListener, ctx);
  const ctrl = ctx.getChatsVoiceController();
  assert.equal(ctrl.bargeIn, 'voice');
  const checkbox = { id: 'settingChatsCallBargeVoice', checked: false };
  ctx.document._onChange({ target: checkbox, preventDefault() {} });
  assert.equal(localStorage.getItem('tb6.chats.call.barge.voice'), '0');
  assert.equal(ctrl.bargeIn, 'tap');
  const doc = buildVoiceSettingsDocument({
    lang: 'ru',
    owl: { gemini: { configured: true }, voice: { provider: 'auto' } },
    voiceBargeEnabled: ctx.ls('chats.call.barge.voice', '1') !== '0',
  });
  assert.doesNotMatch(doc.html, /settingChatsCallBargeVoice[^>]*checked/);
});