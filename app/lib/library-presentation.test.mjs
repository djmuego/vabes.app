import test from 'node:test';
import assert from 'node:assert/strict';
import { matchesLibraryQuery } from './library-presentation.mjs';
test('search matches title, purpose and exact ID without mutating cards', () => {
  const card = Object.freeze({ id:'skill-example', title:'Навык работы', purpose:'Создание проекта' });
  for (const q of ['', 'НАВЫК', 'создание', 'skill-example']) assert.equal(matchesLibraryQuery(card,q), true);
  assert.equal(matchesLibraryQuery(card,'несовпадение'),false);
});
