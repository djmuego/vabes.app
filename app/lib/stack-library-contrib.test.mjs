import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { appendStackSuggestion, publishCustomStack, loadCustomStacks } from './stack-library-contrib.mjs';

test('appendStackSuggestion saves repo line', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'vabes-lib-'));
  const out = appendStackSuggestion(dir, {
    kind: 'repo',
    title: 'Demo stack',
    repository: 'https://github.com/example/demo',
  });
  assert.equal(out.ok, true);
  const custom = loadCustomStacks(dir);
  assert.equal(custom.length, 0);
});

test('publishCustomStack appends entry', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'vabes-lib-p-'));
  const out = publishCustomStack(dir, {
    id: 'owner-demo',
    titleRu: 'Демо',
    summaryRu: 'Краткое описание стека для теста библиотеки знаний.',
    paths: ['app/lib/demo.mjs'],
  });
  assert.equal(out.ok, true);
  assert.equal(loadCustomStacks(dir).length, 1);
});
