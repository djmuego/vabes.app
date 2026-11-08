import { buildOwlVoiceBrainStatusCard } from './owl-voice-route.mjs';

const ELEVEN_FALLBACK = new Set([
  'eleven-auth',
  'eleven-quota',
  'eleven-voice',
  'eleven-down',
  'daily-limit',
  'no-key',
  'provider-browser',
  'play-failed',
]);

/** Map owlBrain.publicStatus().eleven.lastError to owl-voice-route fallback codes. */
export function fallbackCodeFromOwlElevenError(lastError) {
  if (!lastError || typeof lastError !== 'object') return null;
  const code = String(lastError.code || '').toLowerCase();
  if (!code) return null;
  if (ELEVEN_FALLBACK.has(code)) {
    if (code === 'no-key') return 'no-eleven-key';
    return code;
  }
  return 'play-failed';
}

/**
 * Settings / status API composition: owl publicStatus → voiceModule card (W77/W78 wire).
 * @param {object|null|undefined} owl from owlBrain.publicStatus()
 * @param {{ lang?: 'ru'|'en', micGranted?: boolean|null, wakeEnabled?: boolean }} opts
 */
export function voiceModuleCardFromOwlPublic(owl, opts = {}) {
  if (!owl || typeof owl !== 'object') return null;
  const lang = opts.lang === 'en' ? 'en' : 'ru';
  const provider = owl.voice && owl.voice.provider != null ? owl.voice.provider : 'auto';
  const mappedProvider = provider === 'elevenlabs' ? 'auto' : provider;
  return buildOwlVoiceBrainStatusCard({
    lang,
    geminiConfigured: Boolean(owl.gemini && owl.gemini.configured),
    elevenConfigured: Boolean(owl.eleven && owl.eleven.configured),
    micGranted: opts.micGranted ?? null,
    wakeEnabled: Boolean(opts.wakeEnabled),
    provider: mappedProvider,
    lastFallbackCode: fallbackCodeFromOwlElevenError(owl.eleven && owl.eleven.lastError),
  });
}

/** Attach voiceModule.card for consumers of /api/status-style owl blob (source-only wire). */
export function attachVoiceModuleToOwlStatus(owl, opts = {}) {
  if (!owl || typeof owl !== 'object') return owl;
  const card = voiceModuleCardFromOwlPublic(owl, opts);
  if (!card) return owl;
  return { ...owl, voiceModule: { card, route: card.route, playback: card.playback } };
}
