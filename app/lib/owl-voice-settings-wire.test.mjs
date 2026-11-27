import test from 'node:test';
import assert from 'node:assert/strict';
import { buildVoiceSettingsDocument } from './owl-voice-settings-wire.mjs';

test('voice settings panel is non-empty with fixture owl status', () => {
  const doc = buildVoiceSettingsDocument({
    lang: 'ru',
    owl: {
      gemini: { configured: true },
      eleven: { configured: false },
      voice: { provider: 'auto' },
    },
    micGranted: true,
    wakeEnabled: false,
  });
  assert.equal(doc.empty, false);
  assert.match(doc.html, /мозг Gemini|Gemini/);
  assert.match(doc.html, /Звуки|Sounds/);
  assert.match(doc.html, /settingChatsCallBargeVoice/);
  assert.ok(doc.html.length > 80);
});

test('voice barge toggle respects voiceBargeEnabled=false', () => {
  const doc = buildVoiceSettingsDocument({
    lang: 'ru',
    owl: { gemini: { configured: true }, voice: { provider: 'auto' } },
    voiceBargeEnabled: false,
  });
  assert.match(doc.html, /id="settingChatsCallBargeVoice"/);
  assert.doesNotMatch(doc.html, /settingChatsCallBargeVoice" checked/);
});

test('voice settings fallback when owl missing', () => {
  const doc = buildVoiceSettingsDocument({ lang: 'en' });
  assert.equal(doc.empty, true);
  assert.match(doc.html, /Sounds/);
});