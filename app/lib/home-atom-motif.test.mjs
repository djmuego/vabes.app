import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import {
  assertAtomMotifAuraVisible,
  assertAtomMotifWired,
  atomMotifRootVarBlock,
  computeAtomRotorTransforms,
} from './home-atom-motif.mjs';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..');

test('computeAtomRotorTransforms advances primary and counter rotors', () => {
  const a = computeAtomRotorTransforms(0);
  const b = computeAtomRotorTransforms(2);
  assert.notEqual(a.primary, b.primary);
  assert.notEqual(a.secondary, b.secondary);
  assert.match(a.primary, /^rotate\([\d.]+ 300 300\)$/);
});

test('reduced motion freezes atom rotor angles', () => {
  const slow = computeAtomRotorTransforms(99, { reducedMotion: true });
  const again = computeAtomRotorTransforms(200, { reducedMotion: true });
  assert.equal(slow.primary, again.primary);
  assert.equal(slow.secondary, again.secondary);
});

test('atomMotifRootVarBlock exposes gray and decor red tokens', () => {
  const block = atomMotifRootVarBlock();
  assert.match(block, /--vfh-atom-red:#c4615f/);
  assert.match(block, /--vfh-atom-gray:#3a3d42/);
});

test('flow-home source keeps aura visible and wires VabesHomeAtomMotif', () => {
  const flowHome = readFileSync(path.join(root, 'app', 'flow-home.js'), 'utf8');
  const styleStart = flowHome.indexOf('style.textContent = `');
  const css = flowHome.slice(styleStart, styleStart + 12000);
  assertAtomMotifAuraVisible(css);
  assertAtomMotifWired(flowHome);
  assert.match(flowHome, /function applyAtomRotors/);
});

test('embed bundle includes home-atom-motif before flow-home', () => {
  const embed = readFileSync(path.join(root, 'tools', 'embed-home-console.mjs'), 'utf8');
  const motifIdx = embed.indexOf('home-atom-motif.js');
  const flowIdx = embed.lastIndexOf('flow-home.js');
  assert.ok(motifIdx > 0 && flowIdx > motifIdx);
});

test('mutation guard: hidden aura CSS fails visibility assert', () => {
  assert.throws(() => assertAtomMotifAuraVisible('.vfh-aura{display:none!important}'));
});
