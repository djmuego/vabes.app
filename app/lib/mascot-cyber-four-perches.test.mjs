import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const cyberHome = fs.readFileSync(path.join(root, '../brand/agents/retired-cyber-vabes-v01/cyber-home.js'), 'utf8');

test('archived experiment: cyber home skin keeps four-perch row visible', () => {
  assert.doesNotMatch(cyberHome, /\.vfh-perch-row\{display:none/);
  assert.match(cyberHome, /\.vfh-perch-row\{display:block!important/);
});

test('archived experiment: cyber puppet mounts on controller perch figure, not by hiding perch row', () => {
  assert.match(cyberHome, /vfh-perch-slot--controller/);
  assert.match(cyberHome, /controllerHost/);
  assert.doesNotMatch(cyberHome, /\.vfh-center>\.vfh-figure\{display:none/);
});

test('archived experiment: classic controller owl is visually hidden while cyber stage fills the slot', () => {
  assert.match(cyberHome, /cyber-home-stage/);
  assert.match(cyberHome, /vfh-perch-slot--controller \.vfh-owl/);
  assert.match(cyberHome, /figure\.insertBefore\(host/);
});

test('archived experiment: deliberate mutation: re-hiding perch row must fail acceptance', () => {
  const broken = cyberHome.replace(
    '.vfh-root[data-cyber=true] .vfh-perch-row{display:block!important;visibility:visible!important}',
    '.vfh-root[data-cyber=true] .vfh-perch-row{display:none!important}',
  );
  assert.match(broken, /\.vfh-perch-row\{display:none/);
  assert.doesNotMatch(cyberHome, /\.vfh-perch-row\{display:none/);
});
