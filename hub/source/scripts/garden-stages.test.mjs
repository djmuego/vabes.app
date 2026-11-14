import test from 'node:test';
import assert from 'node:assert/strict';
import { GARDEN_STYLES, gardenStage, gardenStageLabel, isGardenStyle } from '../src/layout/garden.ts';

test('unknown readiness stays unknown and increasing progress grows monotonically', () => {
  for (const value of [null, NaN, Infinity, -Infinity]) assert.equal(gardenStage(value), null);
  const stages = Array.from({length: 101}, (_, value) => gardenStage(value));
  assert.equal(stages[0], '01');
  assert.equal(stages[34], '03');
  assert.equal(stages[100], '05');
  assert.deepEqual(stages, [...stages].sort());
  assert.equal(gardenStage(11.99), '01');
  assert.equal(gardenStage(12), '02');
  assert.equal(gardenStage(29.99), '02');
  assert.equal(gardenStage(30), '03');
  assert.equal(gardenStage(70), '04');
});

test('plant catalogues accept new identities and use species-specific completion words', () => {
  assert.ok(isGardenStyle('sunflower'));
  assert.ok(isGardenStyle('rose'));
  assert.ok(!isGardenStyle('06'));
  assert.ok(!isGardenStyle('__proto__'));
  for (const variant of Object.keys(GARDEN_STYLES)) {
    assert.equal(gardenStageLabel(null, variant), 'Стадия неизвестна');
    assert.ok(!/дом|стройк/i.test(gardenStageLabel('05', variant)));
  }
  assert.equal(gardenStageLabel('05', 'wisdom'), 'Дерево выросло');
  assert.equal(gardenStageLabel('05', 'rose'), 'В полном цвету');
  assert.equal(gardenStageLabel('05', 'hemp'), 'Пышный куст');
});

test('trees already have a young crown at ten percent while startup seedlings stay small', () => {
  for (const species of ['tree','oak','wisdom']) {
    assert.equal(gardenStage(0,species),'01');
    assert.equal(gardenStage(5,species),'02');
    assert.equal(gardenStage(10,species),'03');
    assert.equal(gardenStage(20,species),'03');
    assert.equal(gardenStage(100,species),'05');
  }
  assert.equal(gardenStage(10,'hemp'),'01');
});
