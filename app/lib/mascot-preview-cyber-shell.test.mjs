import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const previewHtml = fs.readFileSync(path.join(root, 'app/mascot/preview.html'), 'utf8');

const REQUIRED_MARKERS = [
  'data-style="cyber"',
  'id="styleCyber"',
  '/mascot/cyber/vabes/vabes-puppet.js',
  '/mascot/cyber-vabes-lab.js',
  '/mascot/cyber-preview-style.js',
  'id="cyberVabesStage"',
];

test('mascot preview shell wires live cyber hero style and scripts', () => {
  for (const marker of REQUIRED_MARKERS) {
    assert.match(previewHtml, new RegExp(marker.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
  }
  assert.doesNotMatch(
    previewHtml,
    /Advertise only supported team modes.*pending route\/style integration/s,
  );
});

test('deliberate mutation: preview shell must require cyber style control', () => {
  assert.match(previewHtml, /Кибер · живой герой/);
  const broken = previewHtml.replace('data-style="cyber"', 'data-style="removed"');
  assert.doesNotMatch(broken, /data-style="cyber"/);
});
