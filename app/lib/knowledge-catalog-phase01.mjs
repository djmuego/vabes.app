/**
 * Knowledge catalog phase 0+1 (owner KNOWLEDGE-CATALOG-1110, 11.11.2026).
 * W182 tabs: Professions, Skills, Templates, Methodology, Stacks; chips are not tabs.
 */

import { PLANNING_SUPERHEROES } from './planning-compose-options.mjs';

export const LIBRARY_TAB_ORDER = Object.freeze(['professions', 'skills', 'templates', 'methodology', 'stacks']);

/** @type {Readonly<Record<string, { ru: string, en: string }>>} */
export const LIBRARY_TAB_LABELS = Object.freeze({
  professions: { ru: 'Профессии', en: 'Professions' },
  skills: { ru: 'Навыки', en: 'Skills' },
  templates: { ru: 'Шаблоны', en: 'Templates' },
  methodology: { ru: 'Методика', en: 'Methodology' },
  stacks: { ru: 'Стеки', en: 'Stacks' },
});

/** @type {Readonly<Record<string, { ru: string, en: string }>>} */
export const LIBRARY_CHIP_LABELS = Object.freeze({
  mine: { ru: 'Моё', en: 'Mine' },
  builtin: { ru: 'Встроенное', en: 'Built-in' },
  verified: { ru: 'Проверено', en: 'Verified' },
});

export const LIBRARY_CHIP_ORDER = Object.freeze(['builtin', 'verified', 'mine']);

export const LIBRARY_FROZEN_SECTIONS = Object.freeze([
  { id: 'collections', labelRu: 'Подборки', labelEn: 'Collections' },
  { id: 'school', labelRu: 'Школа', labelEn: 'School' },
  { id: 'curator', labelRu: 'Куратор', labelEn: 'Curator' },
]);

const HERO_SKILL_SPECS = PLANNING_SUPERHEROES.map((hero) => {
  const slug = hero.id.replace(/^\d+-/, '');
  return {
    id: `skill-${slug}`,
    heroId: hero.id,
    nameRu: hero.nameRu,
    nameEn: hero.nameEn,
    tab: 'skills',
    chip: 'builtin',
    authorRu: 'Команда Vabes',
    authorEn: 'Vabes team',
    projectHintRu: 'Стартовый навык героя в любом проекте планирования.',
    projectHintEn: 'Starter hero skill for any planning project.',
  };
});

const METHODOLOGY_CARD = Object.freeze({
  id: 'prompt-vibe-methodology',
  tab: 'methodology',
  chip: 'verified',
  authorRu: 'Александр · WebMoon Pro',
  authorEn: 'Alexander · WebMoon Pro',
  projectHintRu: 'Подключает пакет library/method/vibe версии 1.0.0.',
  projectHintEn: 'Attaches library/method/vibe package version 1.0.0.',
});

/** Static envelope for cards before approved catalog merge. */
export const KNOWLEDGE_CATALOG_STARTER_ENVELOPE = Object.freeze(
  [...HERO_SKILL_SPECS, METHODOLOGY_CARD].map((row) => ({
    ...row,
    status: 'approved',
    exports: Object.freeze(['claude', 'codex', 'cursor']),
    appliedCount: null,
    acceptRateLabel: null,
  })),
);

/**
 * @param {'ru'|'en'} language
 */
export function libraryTabOptionsForUi(language = 'ru') {
  const lang = language === 'en' ? 'en' : 'ru';
  return LIBRARY_TAB_ORDER.map((id) => ({ id, label: LIBRARY_TAB_LABELS[id][lang] }));
}

/**
 * @param {'ru'|'en'} language
 */
export function libraryChipOptionsForUi(language = 'ru') {
  const lang = language === 'en' ? 'en' : 'ru';
  return LIBRARY_CHIP_ORDER.map((id) => ({ id, label: LIBRARY_CHIP_LABELS[id][lang] }));
}

/**
 * @param {'ru'|'en'} language
 */
export function libraryFrozenSectionsForUi(language = 'ru') {
  const lang = language === 'en' ? 'en' : 'ru';
  return LIBRARY_FROZEN_SECTIONS.map((row) => ({
    id: row.id,
    label: row[lang === 'en' ? 'labelEn' : 'labelRu'],
    frozen: true,
  }));
}

/**
 * BOARD-only usage metrics; no fabrication.
 * @returns {{ appliedCount: number|null, acceptRateLabel: string|null }}
 */
export function libraryUsageMetricsFromBoard() {
  return { appliedCount: null, acceptRateLabel: null };
}

/**
 * Map approved index entry + envelope into a UI card.
 * @param {object} approved
 * @param {object} envelope
 * @param {'ru'|'en'} language
 */
export function mapApprovedEntryToUiCard(approved, envelope, language = 'ru') {
  const lang = language === 'en' ? 'en' : 'ru';
  const metrics = libraryUsageMetricsFromBoard();
  const accept =
    metrics.acceptRateLabel ??
    (lang === 'en' ? 'no data' : 'нет данных');
  const applied =
    metrics.appliedCount == null
      ? lang === 'en'
        ? 'no data'
        : 'нет данных'
      : String(metrics.appliedCount);
  return {
    id: approved.id,
    tab: envelope.tab,
    chip: envelope.chip,
    type: approved.type,
    title: approved.title ?? approved.id,
    purpose: approved.purpose || approved.description || '',
    audience: approved.audience,
    projectHint: envelope[lang === 'en' ? 'projectHintEn' : 'projectHintRu'],
    version: approved.pinnedRef ?? approved.pinned_ref,
    author: envelope[lang === 'en' ? 'authorEn' : 'authorRu'],
    reviewDate: approved.nextReviewOn ?? approved.next_review_on ?? approved.auditedOn,
    status: approved.status ?? envelope.status,
    exports: envelope.exports ?? ['claude', 'codex', 'cursor'],
    appliedLabel: applied,
    acceptRateLabel: accept,
    kidSafe: approved.kidSafe ?? approved.kid_safe === 'yes',
  };
}

/**
 * @param {Array<object>} approvedEntries
 * @param {'ru'|'en'} language
 */
export function buildKnowledgeCatalogCards(approvedEntries, language = 'ru') {
  const byId = new Map(approvedEntries.map((e) => [e.id, e]));
  const cards = [];
  for (const envelope of KNOWLEDGE_CATALOG_STARTER_ENVELOPE) {
    const approved = byId.get(envelope.id);
    if (!approved) continue;
    cards.push(mapApprovedEntryToUiCard(approved, envelope, language));
  }
  return cards;
}

/**
 * @param {Array<object>} cards
 * @param {{ tab?: string, chip?: string }} filter
 */
export function filterKnowledgeCatalogCards(cards, filter = {}) {
  let next = cards;
  if (filter.tab) next = next.filter((c) => c.tab === filter.tab);
  if (filter.chip) next = next.filter((c) => c.chip === filter.chip);
  return next;
}

export function knowledgeCatalogNavLabel(language = 'ru') {
  return language === 'en' ? 'Library' : 'Библиотека';
}
