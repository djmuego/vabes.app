import assert from 'node:assert/strict';
import test from 'node:test';
import { APPROVED_FAMILY, fourHomeRoster, isControllerCharacter } from './vabes-family-display.mjs';

test('fourHomeRoster returns V/A/B/E in order with approved names', () => {
  const ru = fourHomeRoster('ru');
  assert.equal(ru.length, 4);
  assert.deepEqual(
    ru.map((r) => r.letter),
    ['V', 'A', 'B', 'E'],
  );
  assert.equal(ru[0].name, 'Вабес');
  assert.equal(ru[0].controller, true);
  assert.equal(ru[3].name, 'Эви');
  const en = fourHomeRoster('en');
  assert.equal(en[0].name, 'Vabes');
  assert.equal(en[3].name, 'Evi');
});

test('isControllerCharacter only vabes', () => {
  assert.equal(isControllerCharacter('vabes'), true);
  assert.equal(isControllerCharacter('ada'), false);
});

test('APPROVED_FAMILY matches canonical five rows', () => {
  assert.equal(APPROVED_FAMILY.length, 4);
  assert.ok(APPROVED_FAMILY.every((row) => row.nameRu && row.nameEn && row.appearanceTheme));
});
