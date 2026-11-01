import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ATELIER_PROFESSIONS,
  pickProfessionLine,
  professionByAppearance,
  professionById
} from './atelier-professions.mjs';

test('eight display professions derive from the shared registry without migrating runtime jobs', () => {
  assert.equal(ATELIER_PROFESSIONS.length, 8);
  assert.equal(new Set(ATELIER_PROFESSIONS.map(p=>p.heroId)).size,8);
  assert.equal(ATELIER_PROFESSIONS.filter(p=>p.initial==='P').length,2);
  assert.equal(professionById('vabes')?.appearance, 'natural');
  assert.equal(professionByAppearance('robot')?.id, 'ada');
  assert.equal(professionById('bytey'), null);
  assert.equal(professionById('bid')?.heroId,'02-bid');
  assert.equal(professionById('evi')?.appearance,'hologram-classic');
});

test('pickProfessionLine avoids repeat until pool exhausted', () => {
  const prof = professionById('vabes');
  const first = pickProfessionLine(prof, 'ru', new Set());
  assert.ok(first.line.length > 10);
  const second = pickProfessionLine(prof, 'ru', first.nextUsed);
  assert.notEqual(first.line, second.line);
  const third = pickProfessionLine(prof, 'ru', second.nextUsed);
  assert.ok(third.line.length > 10);
});

test('mutation guard: wrong id returns empty line', () => {
  const broken = pickProfessionLine(null, 'en', new Set());
  assert.equal(broken.line, '');
});
