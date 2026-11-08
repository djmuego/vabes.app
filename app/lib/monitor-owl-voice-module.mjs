import { attachVoiceModuleToOwlStatus } from './owl-voice-status-wire.mjs';

/** /api/status owl blob: attach reviewed voiceModule card (W77/W78 monitor wire). */
export function enrichMonitorOwlStatus(owl, opts = {}) {
  if (!owl || typeof owl !== 'object') return owl ?? null;
  const lang = opts.lang === 'en' || owl.voice?.lang === 'en' ? 'en' : 'ru';
  return attachVoiceModuleToOwlStatus(owl, {
    lang,
    micGranted: opts.micGranted ?? null,
    wakeEnabled: Boolean(opts.wakeEnabled),
  });
}
