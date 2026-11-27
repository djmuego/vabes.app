/** Preferred TTS path and human-readable fallback reasons (W77/W78; owner 2026-11-07 voice module). */

const FALLBACK_RU = Object.freeze({
  'no-key': 'голос браузера: ключ ElevenLabs не сохранён',
  'daily-limit': 'голос браузера: дневной лимит символов исчерпан',
  'eleven-auth': 'голос браузера: ElevenLabs отклонил ключ',
  'eleven-quota': 'голос браузера: лимит тарифа ElevenLabs исчерпан',
  'eleven-voice': 'голос браузера: голос не найден в аккаунте',
  'eleven-down': 'голос браузера: ElevenLabs не отвечает',
  'provider-browser': 'голос браузера: выбран в настройках',
  'play-failed': 'голос браузера: не удалось воспроизвести ElevenLabs',
  'user-off': 'без озвучки',
  'user-browser': 'голос браузера: выбран в настройках',
  'user-local': 'голос браузера: локальный голос работает в чате и в звонке',
  'no-eleven-key': 'голос браузера: ключа ElevenLabs нет',
});

const FALLBACK_EN = Object.freeze({
  'no-key': 'browser voice: no ElevenLabs key saved',
  'daily-limit': 'browser voice: daily character limit reached',
  'eleven-auth': 'browser voice: ElevenLabs rejected the key',
  'eleven-quota': 'browser voice: ElevenLabs plan quota exhausted',
  'eleven-voice': 'browser voice: voice not found in account',
  'eleven-down': 'browser voice: ElevenLabs unavailable',
  'provider-browser': 'browser voice: selected in settings',
  'play-failed': 'browser voice: could not play ElevenLabs audio',
  'user-off': 'voice off',
  'user-browser': 'browser voice: selected in settings',
  'user-local': 'browser voice: the local voice works in chat and in calls',
  'no-eleven-key': 'browser voice: no ElevenLabs key',
});

/**
 * @param {{ provider?: string, elevenConfigured?: boolean }} input
 * @returns {{ path: 'eleven'|'browser'|'off', intent: string }}
 */
export function resolveOwlVoiceRoute({ provider = 'auto', elevenConfigured = false } = {}) {
  const v = String(provider || 'auto').toLowerCase();
  if (v === 'off') return { path: 'off', intent: 'user-off' };
  if (v === 'browser') return { path: 'browser', intent: 'user-browser' };
  if (v === 'local') return { path: 'browser', intent: 'user-local' };
  if (elevenConfigured && v !== 'browser') return { path: 'eleven', intent: 'eleven-ready' };
  return { path: 'browser', intent: 'no-eleven-key' };
}

/**
 * Label for chrome / settings when audio is actually played.
 * @param {{ path: 'eleven'|'browser'|'off', fallbackCode?: string|null, lang?: 'ru'|'en' }} input
 */
export function describeOwlVoicePlayback(input = {}) {
  const lang = input.lang === 'en' ? 'en' : 'ru';
  const path = input.path === 'eleven' || input.path === 'browser' || input.path === 'off' ? input.path : 'browser';
  if (path === 'off') {
    return { engine: 'off', detail: lang === 'en' ? 'Voice off' : 'Без озвучки' };
  }
  if (path === 'eleven') {
    return { engine: 'elevenlabs', detail: 'ElevenLabs' };
  }
  const code = input.fallbackCode && String(input.fallbackCode);
  const table = lang === 'en' ? FALLBACK_EN : FALLBACK_RU;
  const detail = (code && table[code]) || (lang === 'en' ? 'browser voice' : 'голос браузера');
  return { engine: 'browser', detail, fallbackCode: code || null };
}

/**
 * Settings card «Голос и мозг» status lines (source-only; owl-chat wires later).
 * @param {{
 *   lang?: 'ru'|'en',
 *   geminiConfigured?: boolean,
 *   elevenConfigured?: boolean,
 *   micGranted?: boolean|null,
 *   wakeEnabled?: boolean,
 *   provider?: string,
 *   lastFallbackCode?: string|null,
 * }} input
 */
export function buildOwlVoiceBrainStatusCard(input = {}) {
  const lang = input.lang === 'en' ? 'en' : 'ru';
  const route = resolveOwlVoiceRoute({
    provider: input.provider,
    elevenConfigured: Boolean(input.elevenConfigured),
  });
  const playback = describeOwlVoicePlayback({
    path: route.path === 'eleven' ? 'eleven' : route.path === 'off' ? 'off' : 'browser',
    fallbackCode: input.lastFallbackCode || (route.intent === 'no-eleven-key' ? 'no-eleven-key' : null),
    lang,
  });
  const ok = lang === 'en' ? '✓' : '✓';
  const no = lang === 'en' ? '✗' : '✗';
  const brain = input.geminiConfigured
    ? `${lang === 'en' ? 'brain Gemini' : 'мозг Gemini'} ${ok}`
    : `${lang === 'en' ? 'brain Gemini' : 'мозг Gemini'} ${no}`;
  const voice =
    playback.engine === 'elevenlabs'
      ? `${lang === 'en' ? 'voice ElevenLabs' : 'голос ElevenLabs'} ${ok}`
      : playback.engine === 'off'
        ? `${lang === 'en' ? 'voice' : 'голос'} ${no}`
        : `${lang === 'en' ? 'voice' : 'голос'} ${no} · ${playback.detail}`;
  let mic;
  if (input.micGranted === true) mic = `${lang === 'en' ? 'microphone' : 'микрофон'} ${ok}`;
  else if (input.micGranted === false) mic = `${lang === 'en' ? 'microphone' : 'микрофон'} ${no}`;
  else mic = `${lang === 'en' ? 'microphone' : 'микрофон'} —`;
  const wake = input.wakeEnabled
    ? lang === 'en'
      ? 'wake word on'
      : 'позывной вкл'
    : lang === 'en'
      ? 'wake word off'
      : 'позывной выкл';
  return { brain, voice, mic, wake, route, playback };
}
