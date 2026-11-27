import test from 'node:test';
import assert from 'node:assert/strict';
import {
  resolveOwlVoiceRoute,
  describeOwlVoicePlayback,
  buildOwlVoiceBrainStatusCard,
} from './owl-voice-route.mjs';

test('resolveOwlVoiceRoute: auto uses ElevenLabs when configured', () => {
  assert.deepEqual(resolveOwlVoiceRoute({ provider: 'auto', elevenConfigured: true }), {
    path: 'eleven',
    intent: 'eleven-ready',
  });
});

test('resolveOwlVoiceRoute: auto falls back without key', () => {
  assert.deepEqual(resolveOwlVoiceRoute({ provider: 'auto', elevenConfigured: false }), {
    path: 'browser',
    intent: 'no-eleven-key',
  });
});

test('resolveOwlVoiceRoute: local uses browser path with user-local intent', () => {
  for (const elevenConfigured of [true, false]) {
    assert.deepEqual(resolveOwlVoiceRoute({ provider: 'local', elevenConfigured }), {
      path: 'browser',
      intent: 'user-local',
    });
  }
});

test('describeOwlVoicePlayback: daily-limit reason in RU', () => {
  const d = describeOwlVoicePlayback({ path: 'browser', fallbackCode: 'daily-limit', lang: 'ru' });
  assert.equal(d.engine, 'browser');
  assert.match(d.detail, /дневной лимит/);
});

test('buildOwlVoiceBrainStatusCard: ElevenLabs path when key present', () => {
  const card = buildOwlVoiceBrainStatusCard({
    lang: 'ru',
    geminiConfigured: true,
    elevenConfigured: true,
    micGranted: true,
    wakeEnabled: true,
    provider: 'auto',
  });
  assert.match(card.brain, /Gemini ✓/);
  assert.match(card.voice, /ElevenLabs ✓/);
  assert.match(card.mic, /микрофон ✓/);
  assert.equal(card.wake, 'позывной вкл');
});

test('mutation guard: wrong path must not label ElevenLabs when daily-limit fallback', () => {
  const bad = describeOwlVoicePlayback({ path: 'eleven', fallbackCode: 'daily-limit', lang: 'ru' });
  assert.notEqual(bad.engine, 'browser', 'deliberate mutation: eleven path hides fallback');
  const good = describeOwlVoicePlayback({ path: 'browser', fallbackCode: 'daily-limit', lang: 'ru' });
  assert.equal(good.engine, 'browser');
});
