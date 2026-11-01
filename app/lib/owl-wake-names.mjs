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
