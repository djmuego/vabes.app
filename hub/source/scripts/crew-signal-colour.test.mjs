import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const sourceRoot = fileURLToPath(new URL('../', import.meta.url));
const repoRoot = path.resolve(sourceRoot, '..', '..');
const css = fs.readFileSync(path.join(sourceRoot, 'src/components/ground-crew.css'), 'utf8');
const bundle = fs.readFileSync(path.join(repoRoot, 'hub/index.html'), 'utf8');

test('crew signal default dot is neutral, not alarm red', () => {
  assert.match(css, /\.gx-crew-signal::before\s*\{[\s\S]*?background:\s*#3a4046/);
  assert.match(css, /border:\s*1px solid #7b858d/);
  assert.doesNotMatch(css, /#392120/);
  assert.doesNotMatch(css, /#a65e55/);
  assert.doesNotMatch(bundle, /#392120/);
});