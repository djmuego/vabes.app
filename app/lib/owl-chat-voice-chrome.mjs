import { resolveOwlVoiceRoute, describeOwlVoicePlayback } from './owl-voice-route.mjs';
import { fallbackCodeFromOwlElevenError } from './owl-voice-status-wire.mjs';

/** Whether an assistant reply should trigger TTS (W77 voice module §b). */
export function shouldSpeakChatReply({ speakReplies = true, provider = 'auto', elevenConfigured = false } = {}) {
  if (speakReplies === false) return false;
  return resolveOwlVoiceRoute({ provider, elevenConfigured }).path !== 'off';
}

/**
 * Header line under the owl title: brain · actual or intended voice path with reason.
 * @param {object|null|undefined} owl
 * @param {'ru'|'en'} lang
 * @param {ReturnType<describeOwlVoicePlayback>|null|undefined} activePlayback last speak() path
 */
function architectBrainLabel(owl, L) {
  const ch = String(owl?.planning?.architectChannel || 'cursor').toLowerCase();
  const byChannel = {
    cursor: 'Cursor CLI',
    codex: 'Codex CLI',
    claude: 'Claude CLI',
    gemini: owl?.gemini?.configured ? 'Gemini API' : 'Gemini API',
    deepseek: 'DeepSeek API',
  };
  return byChannel[ch] || 'Cursor CLI';
}

export function formatOwlChatModeLine(owl, lang, activePlayback) {
  const L = lang === 'en' ? 'en' : 'ru';
  if (!owl) {
    return L === 'en' ? 'vabes.app · connecting…' : 'vabes.app · подключаюсь…';
  }
  const brain = architectBrainLabel(owl, L);
  if (activePlayback?.detail) return `${brain} · ${activePlayback.detail}`;
  const provider = owl.voice?.provider ?? 'auto';
  const mapped = provider === 'elevenlabs' ? 'auto' : provider;
  const route = resolveOwlVoiceRoute({
    provider: mapped,
    elevenConfigured: Boolean(owl.eleven?.configured),
  });
  const path = route.path === 'eleven' ? 'eleven' : route.path === 'off' ? 'off' : 'browser';
  const playback = describeOwlVoicePlayback({
    path,
    fallbackCode: fallbackCodeFromOwlElevenError(owl.eleven?.lastError),
    lang: L,
  });
  return `${brain} · ${playback.detail}`;
}

/**
 * @param {{ usedPath: 'eleven'|'browser'|'off', ttsError?: { code?: string }|null, lang?: 'ru'|'en' }} input
 */
export function playbackFromSpeakAttempt(input = {}) {
  const L = input.lang === 'en' ? 'en' : 'ru';
  const used = input.usedPath === 'eleven' || input.usedPath === 'browser' || input.usedPath === 'off'
    ? input.usedPath
    : 'browser';
  if (used === 'eleven') return describeOwlVoicePlayback({ path: 'eleven', lang: L });
  if (used === 'off') return describeOwlVoicePlayback({ path: 'off', lang: L });
  const fromApi = input.ttsError ? fallbackCodeFromOwlElevenError(input.ttsError) : null;
  const code = fromApi || 'play-failed';
  return describeOwlVoicePlayback({ path: 'browser', fallbackCode: code, lang: L });
}
