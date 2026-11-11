/** Approved VABES family display metadata (OWL-NAMES-VABES / W94). No permissions or voice side effects. */

export const FOUR_HOME_CHARACTER_IDS = Object.freeze(['vabes', 'ada', 'bytey', 'evi']);

/** Frozen copy aligned with plans/characters/vabes-family-approved.json */
export const APPROVED_FAMILY = Object.freeze([
  {
    id: 'vabes',
    letter: 'V',
    nameRu: 'Вабес',
    nameEn: 'Vabes',
    roleRu: 'Главный архитектор и продукт',
    roleEn: 'Chief architect and product',
    appearanceTheme: 'natural',
  },
  {
    id: 'ada',
    letter: 'A',
    nameRu: 'Ада',
    nameEn: 'Ada',
    roleRu: 'Разработка и DevOps',
    roleEn: 'Development and DevOps',
    appearanceTheme: 'robot',
  },
  {
    id: 'bytey',
    letter: 'B',
    nameRu: 'Байти',
    nameEn: 'Bytey',
    roleRu: 'Тестирование и дежурство',
    roleEn: 'QA and on-call',
    appearanceTheme: 'hologram-classic',
  },
  {
    id: 'evi',
    letter: 'E',
    nameRu: 'Эви',
    nameEn: 'Evi',
    roleRu: 'Ревью и безопасность',
    roleEn: 'Review and security',
    appearanceTheme: 'hologram',
  },
]);

/**
 * @param {'ru'|'en'} language
 * @returns {ReadonlyArray<{id:string,letter:string,name:string,role:string,theme:string,controller:boolean}>}
 */
export function fourHomeRoster(language = 'ru') {
  const en = language === 'en';
  return FOUR_HOME_CHARACTER_IDS.map((id, index) => {
    const row = APPROVED_FAMILY.find((c) => c.id === id);
    if (!row) throw new Error(`missing family row: ${id}`);
    return Object.freeze({
      id: row.id,
      letter: row.letter,
      name: en ? row.nameEn : row.nameRu,
      role: en ? row.roleEn : row.roleRu,
      theme: row.appearanceTheme,
      controller: index === 0,
    });
  });
}

/** @param {string} characterId */
export function isControllerCharacter(characterId) {
  return characterId === 'vabes';
}

export const CONTROLLER_WAKE_ALIASES = Object.freeze({
  ru: Object.freeze(['вайбис', 'вайбс', 'вайбес', 'вабес', 'вабс', 'вибес', 'вибис', 'вайб', 'vibe']),
  en: Object.freeze(['vabes', 'vibes', 'vibe', 'вайб']),
});

/** Legacy names that must not activate the mic for both old main and new Sofa character. */
export const BLOCKED_AMBIGUOUS_WAKE = Object.freeze(['sofa', 'софа']);

/**
 * @param {'ru'|'en'} language
 * @param {string} [customName] user override from settings (≤24 chars, lowercased by caller)
 * @returns {string[]}
 */
export function controllerWakeAliases(language = 'ru', customName = '') {
  const base = language === 'en' ? CONTROLLER_WAKE_ALIASES.en : CONTROLLER_WAKE_ALIASES.ru;
  const custom = String(customName || '').trim().toLowerCase();
  const blocked = new Set(BLOCKED_AMBIGUOUS_WAKE);
  return [...new Set([custom, ...base].filter((n) => n && !blocked.has(n)))];
}
