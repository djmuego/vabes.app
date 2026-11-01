import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import vm from 'node:vm';
import { stripTypeScriptTypes } from 'node:module';

const root = join(dirname(fileURLToPath(import.meta.url)), 'source');

async function loadTs(name, imports = {}) {
  let source = stripTypeScriptTypes(await readFile(join(root, name), 'utf8'), { mode: 'strip' });
  source = source.replace(/^import\s+[^;]+;\s*$/gm, '');
  source = source.replace(/\bexport\s+(?=(?:const|function|class)\b)/g, '');
  const names = [...source.matchAll(/^(?:const|function|class)\s+(\w+)/gm)].map(match => match[1]);
  const context = { ...imports };
  vm.runInNewContext(`${source}\n;globalThis.__exports = { ${names.join(', ')} };`, context, { filename: name });
  return context.__exports;
}

const tuning = await loadTs('scene-tuning.ts');
const motion = await loadTs('hybrid-motion.ts', { ...tuning, Math });

function view(overrides = {}) {
  return {
    online: true, micOn: true, privacy: false, processing: false,
    speaking: false, listening: false, permission: false,
    inputLevel: 0, outputLevel: 0, errorKey: undefined, links: [],
    ...overrides,
  };
}

test('offline and asleep retain honest mode while ambient motion continues without voice signals', () => {
  for (const [label, stateView] of [
    ['offline', view({ online: false, micOn: false })],
    ['asleep', view({ micOn: false })],
  ]) {
    const state = motion.createHybridMotion();
    motion.advanceHybrid(state, .05, stateView, false, [0, 0]);
    assert.equal(state.mode, label);
    assert.ok(state.time > .05, `${label} clock should advance at an ambient rate`);
    assert.ok(state.travel > .05, `${label} travel should advance at an ambient rate`);
    assert.equal(state.input, 0);
    assert.equal(state.output, 0);
    assert.equal(state.wave, 0);
    assert.equal(state.listening, 0);
    assert.equal(state.thinking, 0);
    assert.equal(state.speaking, 0);
    assert.equal(state.working, 0);
    assert.equal(state.waiting, 0);
    assert.ok(Number.isFinite(state.scale));
  }
});

test('privacy and reduced motion freeze ambient clock and travel', () => {
  for (const [label, stateView, reduced] of [
    ['private', view({ privacy: true }), false],
    ['reduced', view(), true],
  ]) {
    const state = motion.createHybridMotion();
    state.time = 3;
    state.travel = 7;
    const beforeAngle = state.angle;
    motion.advanceHybrid(state, .05, stateView, reduced, [0, 0]);
    assert.equal(state.time, 3, `${label} clock`);
    assert.equal(state.travel, 7, `${label} travel`);
    assert.equal(state.angle, beforeAngle, `${label} rotation`);
  }
});

test('ambient motion clamps large frame deltas and scale remains finite and bounded', () => {
  for (const stateView of [view({ online: false }), view({ micOn: false })]) {
    const state = motion.createHybridMotion();
    motion.advanceHybrid(state, 20, stateView, false, [0, 0]);
    assert.ok(state.time <= .05 * 1.61);
    assert.ok(state.travel <= .05 * 1.51);
    assert.ok(Number.isFinite(state.scale));
    assert.ok(state.scale >= .97 && state.scale <= 1.04);
  }
});

test('sphere centre tuning stays dark', () => {
  assert.equal(tuning.SPHERE_CORE_LIFT, 0);
  assert.ok(tuning.CENTRE_WELL.depth < 1);
});
