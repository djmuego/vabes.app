import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { readKnowledge, searchKnowledge } from './vabes-mcp-knowledge.mjs';

test('knowledge search finds a project note while refusing paths outside knowledge roots', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'vabes-mcp-knowledge-'));
  try {
    fs.mkdirSync(path.join(root, '.business'));
    fs.mkdirSync(path.join(root, 'plans'));
    fs.writeFileSync(path.join(root, '.business', 'product.md'), 'Project galaxy has live cycles.\n', 'utf8');
    fs.writeFileSync(path.join(root, 'private.md'), 'private data', 'utf8');
    const found = searchKnowledge('live cycles', { root });
    assert.equal(found.results[0]?.path, '.business/product.md');
    assert.equal(readKnowledge(found.results[0].path, { root }).text, 'Project galaxy has live cycles.\n');
    assert.throws(() => readKnowledge('private.md', { root }), /outside allowed roots/);
    assert.throws(() => readKnowledge('../private.md', { root }));
  } finally {
    assert.ok(root.startsWith(os.tmpdir() + path.sep));
    fs.rmSync(root, { recursive: true, force: true });
  }
});
