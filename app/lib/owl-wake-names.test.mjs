import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { CONTROLLER_WAKE_ALIASES } from './vabes-family-display.mjs';
import {
  buildOwlChatWakeNames,
  formatWakeListeningPill,
  formatWakeListeningPillShort,
} from './owl-wake-names.mjs';
import { assertOwlChatWakeNamesWiring } from './owl-wake-names-owl-chat-bind.mjs';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const owlChatPath = path.join(root, 'app/owl-chat.js');

test('buildOwlChatWakeNames includes approved Vabes call-sign variants', () => {
  const ru = buildOwlChatWakeNames('ru');
  for (const alias of CONTROLLER_WAKE_ALIASES.ru) {
    assert.ok(ru.includes(alias), `missing ru alias ${alias}`);
  }
  assert.ok(ru.includes('сова'));
  const en = buildOwlChatWakeNames('en');
  for (const alias of CONTROLLER_WAKE_ALIASES.en) {
    assert.ok(en.includes(alias), `missing en alias ${alias}`);
  }
});

test('buildOwlChatWakeNames merges custom name and blocks ambiguous Sofa', () => {
  const merged = buildOwlChatWakeNames('ru', 'Мой');
  assert.equal(merged[0], 'мой');
  assert.ok(!merged.includes('софа'));
  assert.deepEqual(buildOwlChatWakeNames('en', 'Sofa'), buildOwlChatWakeNames('en'));
});

test('formatWakeListeningPill mentions Vabes and legacy Sova/Owl', () => {
  assert.match(formatWakeListeningPill('ru'), /Вабс/);
  assert.match(formatWakeListeningPill('ru'), /Сова/);
  assert.match(formatWakeListeningPill('en'), /Vabes/i);
  assert.match(formatWakeListeningPillShort('en'), /^●/);
});

test('owl-chat source delegates wakeNames to VabesOwlWakeNames runtime', () => {
  const src = fs.readFileSync(owlChatPath, 'utf8');
  assert.doesNotThrow(() => assertOwlChatWakeNamesWiring(src));
});

test('mutation guard: inline duplicate call-sign list must fail wiring assert', () => {
  const src = fs.readFileSync(owlChatPath, 'utf8');
  const broken = src.replace(
    'buildOwlChatWakeNames',
    'buildOwlChatWakeNamesX',
  ) + "\nfunction wakeNames(){return ['вайбис'];}\n";
  assert.throws(() => assertOwlChatWakeNamesWiring(broken));
});
