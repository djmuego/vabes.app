import test from 'node:test';
import assert from 'node:assert/strict';
import { enrichMonitorOwlStatus } from './monitor-owl-voice-module.mjs';

const OWL = {
  version: 2,
  gemini: { configured: true },
  eleven: { configured: false, lastError: { code: 'no-key' } },
  voice: { provider: 'auto', lang: 'ru' },
};

test('enrichMonitorOwlStatus adds voiceModule on /api/status-shaped owl blob', () => {
  const out = enrichMonitorOwlStatus(OWL);
  assert.equal(out.version, 2);
  assert.ok(out.voiceModule?.card);
  assert.match(out.voiceModule.card.voice, /ElevenLabs/);
});

test('enrichMonitorOwlStatus passes null through', () => {
  assert.equal(enrichMonitorOwlStatus(null), null);
});

test('mutation guard: enrich must not skip voiceModule attachment', () => {
  const out = enrichMonitorOwlStatus(OWL);
  assert.ok(out.voiceModule, 'deliberate mutation: monitor wire bypassed');
  assert.equal(out.voiceModule.playback.engine, 'browser');
});
