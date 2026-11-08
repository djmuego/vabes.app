import test from 'node:test';
import assert from 'node:assert/strict';
import {
  attachVoiceModuleToOwlStatus,
  fallbackCodeFromOwlElevenError,
  voiceModuleCardFromOwlPublic,
} from './owl-voice-status-wire.mjs';

const OWL_FIXTURE = {
  gemini: { configured: true },
  eleven: { configured: true, lastError: { code: 'eleven-quota', at: 1 } },
  voice: { provider: 'auto' },
};

test('fallbackCodeFromOwlElevenError maps quota and no-key', () => {
  assert.equal(fallbackCodeFromOwlElevenError({ code: 'eleven-quota' }), 'eleven-quota');
  assert.equal(fallbackCodeFromOwlElevenError({ code: 'no-key' }), 'no-eleven-key');
  assert.equal(fallbackCodeFromOwlElevenError(null), null);
});

test('voiceModuleCardFromOwlPublic reflects configured keys and fallback', () => {
  const card = voiceModuleCardFromOwlPublic(OWL_FIXTURE, { lang: 'ru', micGranted: false, wakeEnabled: false });
  assert.ok(card);
  assert.match(card.voice, /ElevenLabs ✓/);
  assert.match(card.mic, /микрофон ✗/);
  const browserFallback = voiceModuleCardFromOwlPublic(
    { ...OWL_FIXTURE, voice: { provider: 'browser' } },
    { lang: 'ru' },
  );
  assert.match(browserFallback.voice, /лимит тарифа/);
});

test('attachVoiceModuleToOwlStatus adds voiceModule without dropping owl fields', () => {
  const out = attachVoiceModuleToOwlStatus({ ...OWL_FIXTURE, version: 3 }, { lang: 'en', wakeEnabled: true });
  assert.equal(out.version, 3);
  assert.ok(out.voiceModule.card);
  assert.equal(out.voiceModule.playback.engine, 'elevenlabs');
});

test('mutation guard: missing fallback mapping must not hide eleven-quota', () => {
  const err = { code: 'eleven-quota' };
  const bad = fallbackCodeFromOwlElevenError(err);
  assert.notEqual(bad, null, 'deliberate mutation: quota error ignored');
  const card = voiceModuleCardFromOwlPublic(
    {
      gemini: { configured: false },
      eleven: { configured: true, lastError: err },
      voice: { provider: 'browser' },
    },
    { lang: 'ru' },
  );
  assert.match(card.voice, /лимит/);
});
