import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'url';
import {
  PPL_HEADER_RULE,
  PPL_HEADER_STATS_RULE,
  PPL_HEADER_STATS_ITEM_RULE,
  PPL_HEADER_STATS_DD_RULE,
  PPL_PROJECT_NAME_WRAP_RULE,
  PPL_PROJECT_INSTRUCTIONS_WRAP_RULE,
} from './ppl-header-layout.mjs';

const libDir = path.dirname(fileURLToPath(import.meta.url));
const html = fs.readFileSync(path.join(libDir, '..', 'index.html'), 'utf8');

const canonicalRules = [
  PPL_HEADER_RULE,
  PPL_HEADER_STATS_RULE,
  PPL_HEADER_STATS_ITEM_RULE,
  PPL_PROJECT_INSTRUCTIONS_WRAP_RULE,
];

test('ppl-header grid reserves a non-zero main column minimum', () => {
  assert.match(PPL_HEADER_RULE, /grid-template-columns:minmax\(320px/);
  assert.match(html, /minmax\(320px,1fr\) fit-content\(50%\)/);
});

test('ppl-header-stats wraps and matches canonical source', () => {
  assert.match(PPL_HEADER_STATS_RULE, /flex-wrap:wrap/);
  for (const rule of canonicalRules) {
    assert.ok(html.includes(rule), `index.html missing rule: ${rule.slice(0, 48)}…`);
  }
  assert.match(html, /\.ppl-project-name\{[^}]*overflow-wrap:break-word/);
  assert.match(html, /\.ppl-header-stats dd\{[^}]*overflow-wrap:break-word;max-width:48ch/);
  assert.equal(PPL_PROJECT_NAME_WRAP_RULE, '.ppl-project-name{overflow-wrap:break-word}');
});