import test from 'node:test';
import assert from 'node:assert/strict';
import { formatFourPerchSlotLabels } from './home-perch-label.mjs';

test('formatFourPerchSlotLabels exposes name, role and accessible label', () => {
  const out = formatFourPerchSlotLabels({
    letter: 'V',
    name: 'Вабес',
    role: 'Главный архитектор и продукт',
    controller: true,
  });
  assert.equal(out.nameText, 'Вабес');
  assert.equal(out.roleText, 'Главный архитектор и продукт');
  assert.match(out.ariaLabel, /Вабес/);
  assert.match(out.ariaLabel, /controller/);
});

test('formatFourPerchSlotLabels falls back without role', () => {
  const out = formatFourPerchSlotLabels({ letter: 'B', name: 'Bytey', role: '' });
  assert.equal(out.nameText, 'Bytey');
  assert.equal(out.roleText, '');
  assert.equal(out.ariaLabel, 'B · Bytey');
});

test('mutation guard: controller flag affects aria only', () => {
  const base = formatFourPerchSlotLabels({ letter: 'E', name: 'Evi', role: 'Review' });
  const withCtrl = formatFourPerchSlotLabels({ letter: 'E', name: 'Evi', role: 'Review', controller: true });
  assert.equal(base.nameText, withCtrl.nameText);
  assert.notEqual(base.ariaLabel, withCtrl.ariaLabel);
});
