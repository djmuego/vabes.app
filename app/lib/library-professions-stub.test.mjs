import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { LIBRARY_TAB_ORDER, libraryTabOptionsForUi } from './knowledge-catalog-phase01.mjs';
import { PROFESSION_STUB_ENVELOPE } from './library-professions-stub-envelope.mjs';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));

test('library tabs start with professions per owner order', () => {
  assert.deepEqual(LIBRARY_TAB_ORDER, ['professions', 'skills', 'templates', 'methodology', 'stacks']);
  const tabs = libraryTabOptionsForUi('ru');
  assert.equal(tabs[0].id, 'professions');
  assert.equal(tabs[0].label, 'Профессии');
});

test('stub envelope matches canonical JSON file', () => {
  const jsonPath = path.join(ROOT, 'library/professions/_stubs.json');
  const file = JSON.parse(fs.readFileSync(jsonPath, 'utf8'));
  assert.equal(file.stub, true);
  assert.equal(PROFESSION_STUB_ENVELOPE.professions.length, 8);
  assert.deepEqual(
    PROFESSION_STUB_ENVELOPE.professions.map((p) => p.id),
    file.professions.map((p) => p.id),
  );
  for (const row of file.professions) assert.equal(row.stub, true);
});

test('every profession card level is a known badge', () => {
  const keys = Object.keys(PROFESSION_STUB_ENVELOPE.levelLabels);
  for (const p of PROFESSION_STUB_ENVELOPE.professions) {
    assert.ok(keys.includes(p.level));
    assert.equal(p.countsLabelRu, 'нет данных');
  }
});

test('training level 3 is frozen in stub', () => {
  const lvl3 = PROFESSION_STUB_ENVELOPE.trainingLevels.find((l) => l.id === 3);
  assert.equal(lvl3?.frozen, true);
});
