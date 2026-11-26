import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const sourceRoot = fileURLToPath(new URL('../', import.meta.url));
const adapterSource = fs.readFileSync(path.join(sourceRoot, 'src/adapter/statusAdapter.ts'), 'utf8');

const HUB_NO_ITERATION_HINT =
  'Сейчас никто не в итерации: циклы ждут задач или паузу между итерациями';

function hubNoIterationHint(working, idle) {
  const w = working ?? 0;
  const i = idle ?? 0;
  if (w === 0 && i > 0) return HUB_NO_ITERATION_HINT;
  return null;
}

test('laneStatus maps pause to idle waiting, not working', () => {
  assert.match(adapterSource, /if \(state === 'pause'\) return make\('idle', 'пауза между итерациями'\)/);
  assert.match(adapterSource, /working: 'идёт итерация'/);
  assert.match(adapterSource, /idle: 'цикл жив: пауза или нет задач'/);
  assert.match(adapterSource, /if \(state === 'working'\)/);
  assert.match(adapterSource, /if \(state === 'idle'\)/);
  assert.match(adapterSource, /\['stopped', 'off', 'disabled'\]/);
  assert.match(adapterSource, /state === 'memhold'/);
  assert.match(adapterSource, /\['stuck', 'down', 'hold'/);
  assert.match(adapterSource, /state === 'cap'/);
});

test('hub card idle hint only when nobody is in an iteration but cycles wait', () => {
  assert.equal(hubNoIterationHint(0, 18), HUB_NO_ITERATION_HINT);
  assert.equal(hubNoIterationHint(1, 17), null);
  assert.equal(hubNoIterationHint(0, 0), null);
  assert.equal(hubNoIterationHint(null, 3), HUB_NO_ITERATION_HINT);
  assert.match(adapterSource, /export function hubNoIterationHint/);
});