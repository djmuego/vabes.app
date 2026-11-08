import test from 'node:test';
import assert from 'node:assert/strict';
import { getStackLibraryCatalog, getStackLibraryEntry, VABES_STACK_LIBRARY } from './vabes-stack-library.mjs';

test('stack library: MCP is first entry', () => {
  const sorted = [...VABES_STACK_LIBRARY].sort((a, b) => a.order - b.order);
  assert.equal(sorted[0]?.id, 'mcp-host-stdio');
  assert.equal(sorted[1]?.id, 'telegram-remote-wire');
});

test('getStackLibraryCatalog includes workflow', () => {
  const cat = getStackLibraryCatalog();
  assert.ok(cat.workflowRu);
  assert.equal(cat.entries.length, VABES_STACK_LIBRARY.length);
});

test('getStackLibraryEntry finds telegram', () => {
  const row = getStackLibraryEntry('telegram-remote-wire');
  assert.equal(row?.status, 'planned');
});
