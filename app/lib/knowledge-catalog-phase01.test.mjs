import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  LIBRARY_TAB_ORDER,
  buildKnowledgeCatalogCards,
  filterKnowledgeCatalogCards,
  knowledgeCatalogNavLabel,
  libraryUsageMetricsFromBoard,
} from './knowledge-catalog-phase01.mjs';

test('tabs follow owner canon with professions first and stacks last', () => {
  assert.deepEqual(LIBRARY_TAB_ORDER, ['professions', 'skills', 'templates', 'methodology', 'stacks']);
  assert.equal(knowledgeCatalogNavLabel('ru'), 'Библиотека');
});

test('usage metrics stay honest without BOARD evidence', () => {
  assert.deepEqual(libraryUsageMetricsFromBoard(), { appliedCount: null, acceptRateLabel: null });
});

test('starter envelope maps approved index rows to UI cards', () => {
  const approved = [
    {
      id: 'skill-vabes',
      type: 'skill',
      status: 'approved',
      title: 'Навык Vabes',
      purpose: 'Координация.',
      description: 'Координация.',
      pinnedRef: '1.0.0',
      audience: 'learners',
      nextReviewOn: '2027-05-01',
    },
    {
      id: 'prompt-vibe-methodology',
      type: 'prompt',
      status: 'approved',
      title: 'Методика Vibe',
      purpose: 'Пакет методики.',
      description: 'Пакет методики.',
      pinnedRef: '1.0.0',
      audience: 'internal',
      nextReviewOn: '2027-05-01',
    },
  ];
  const cards = buildKnowledgeCatalogCards(approved, 'ru');
  assert.equal(cards.length, 2);
  assert.equal(cards[0].tab, 'skills');
  assert.equal(cards[1].tab, 'methodology');
  assert.equal(cards[0].acceptRateLabel, 'нет данных');
  const skillsOnly = filterKnowledgeCatalogCards(cards, { tab: 'skills', chip: 'builtin' });
  assert.equal(skillsOnly.length, 1);
});
