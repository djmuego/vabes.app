import test from 'node:test';
import assert from 'node:assert/strict';
import { buildVoiceSettingsDocument } from './owl-voice-settings-wire.mjs';
import { chatsCallBargeInFromVoiceSetting } from './chats-call-lobby.mjs';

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