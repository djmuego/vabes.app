import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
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

test('owner methodology is published once with readable canonical sources', () => {
  const catalog = getStackLibraryCatalog();
  const entries = catalog.entries.filter((entry) => entry.id === 'vabes-business-obsidian-method');
  assert.equal(entries.length, 1);
  const entry = entries[0];
  assert.equal(entry.status, 'live');
  assert.ok(entry.paths.includes('.business/Методика Vibe — полный пакет для базы знаний.md'));
  assert.ok(entry.paths.includes('.business/Методика Vibe — аудит и развитие 10.11.md'));
  assert.ok(entry.paths.includes('library/method/vibe/README.md'));
  const projectRoot = fileURLToPath(new URL('../../', import.meta.url));
  for (const source of entry.paths) {
    assert.equal(fs.existsSync(path.join(projectRoot, source)), true, source);
  }
  assert.equal(getStackLibraryEntry(entry.id), entry);
});

test('MCP server is distinct from the host and has no cycle commands', () => {
  const server = getStackLibraryEntry('vabes-mcp-server');
  assert.equal(server?.status, 'live');
  assert.ok(server.paths.includes('MCP/README.md'));
  assert.ok(server.paths.includes('.business/MCP Vabes — база знаний и совместимость с Луной.md'));
  assert.match(server.summaryEn, /9 tools.*8 read\/check.*note writer/i);
  assert.match(server.summaryEn, /no cycle commands/i);
  assert.notEqual(server.id, getStackLibraryEntry('mcp-host-stdio').id);
});
