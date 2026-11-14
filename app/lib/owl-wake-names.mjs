import { controllerWakeAliases } from './vabes-family-display.mjs';

/** Legacy owl nicknames kept for existing users; controller call-sign is Vabes (OWL-NAMES). */
const LEGACY_WAKE = Object.freeze({
  ru: Object.freeze(['сова', 'совушка']),
  en: Object.freeze(['owl', 'hey owl']),
});

/**
 * @param {'ru'|'en'} language
 * @param {string} [customName]
 * @returns {string[]}
 */
export function buildOwlChatWakeNames(language = 'ru', customName = '') {
  const lang = language === 'en' ? 'en' : 'ru';
  const approved = controllerWakeAliases(lang, customName);
  const legacy = LEGACY_WAKE[lang];
  return [...new Set([...approved, ...legacy])];
}

/** On-screen wake badge while the mic listens (voice module §d). */
export function formatWakeListeningPill(language = 'ru') {
  return language === 'en'
    ? 'Listening: say “Vibe, …”, “Vibes, …” or “Vabes, …”'
    : 'Слушаю: скажи «Вайб, …», «Вайбис, …» или «Вабес, …»';
}

export function formatWakeListeningPillShort(language = 'ru') {
  const line = formatWakeListeningPill(language);
  return `● ${line}`;
}

export function formatWakeOffHint(language = 'ru') {
  return language === 'en'
    ? 'Click to turn the wake word off'
    : 'Нажми, чтобы выключить позывной';
}

export function formatWakeSettingsLabel(language = 'ru') {
  return language === 'en'
    ? 'Wake word: listen for “Vibe, …”, “Vibes, …” or “Vabes, …” (mic stays on while this tab is open)'
    : 'Позывной: слушать «Вайб, …», «Вайбис, …» или «Вабес, …» (микрофон включён, пока вкладка открыта)';
}
