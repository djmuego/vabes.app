import test from 'node:test';
import assert from 'node:assert/strict';
import {
  shouldSpeakChatReply,
  formatOwlChatModeLine,
  playbackFromSpeakAttempt,
} from './owl-chat-voice-chrome.mjs';

test('shouldSpeakChatReply: off when user disabled speak', () => {
  assert.equal(
    shouldSpeakChatReply({ speakReplies: false, provider: 'auto', elevenConfigured: true }),
    false,
  );
});

test('shouldSpeakChatReply: on when speak enabled and voice not off', () => {
  assert.equal(shouldSpeakChatReply({ speakReplies: true, provider: 'auto', elevenConfigured: true }), true);
});

test('formatOwlChatModeLine: shows daily-limit during active browser playback', () => {
  const line = formatOwlChatModeLine(
    { gemini: { configured: true }, voice: { provider: 'auto' }, eleven: { configured: true } },
    'ru',
    playbackFromSpeakAttempt({ usedPath: 'browser', ttsError: { code: 'daily-limit' }, lang: 'ru' }),
  );
  assert.match(line, /Gemini/);
  assert.match(line, /дневной лимит/);
});

test('formatOwlChatModeLine: ElevenLabs when configured and no active playback yet', () => {
  const line = formatOwlChatModeLine(
    { gemini: { configured: true }, voice: { provider: 'auto' }, eleven: { configured: true } },
    'ru',
    null,
  );
  assert.match(line, /ElevenLabs/);
});

test('playbackFromSpeakAttempt: eleven path label', () => {
  const p = playbackFromSpeakAttempt({ usedPath: 'eleven', lang: 'en' });
  assert.equal(p.engine, 'elevenlabs');
  assert.equal(p.detail, 'ElevenLabs');
});

test('playbackFromSpeakAttempt mutation guard: tts error maps to RU fallback', () => {
  const p = playbackFromSpeakAttempt({
    usedPath: 'browser',
    ttsError: { code: 'eleven-auth' },
    lang: 'ru',
  });
  assert.match(p.detail, /ElevenLabs отклонил/);
});
