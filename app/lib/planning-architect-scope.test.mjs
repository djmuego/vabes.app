import test from 'node:test';
import assert from 'node:assert/strict';
import { architectMcpStatusPromptLines } from './planning-architect-mcp-status.mjs';
import { architectScopePromptLines, resolveArchitectProjectScope } from './planning-architect-scope.mjs';

const PROJECTS = [
  { key: 'vabes', name: 'Vabes' },
  { key: 'luna', name: 'Luna' },
  { key: 'webmoon', name: 'WebMoon' },
];

test('resolveArchitectProjectScope modes', () => {
  assert.equal(resolveArchitectProjectScope(['vabes'], PROJECTS).mode, 'single');
  assert.equal(resolveArchitectProjectScope(['vabes', 'luna'], PROJECTS).mode, 'multi');
  assert.equal(resolveArchitectProjectScope(['vabes', 'luna', 'webmoon'], PROJECTS).mode, 'all');
});

test('architect MCP status prompt line is localized', () => {
  assert.match(architectMcpStatusPromptLines('en')[0], /vabes_board_status/);
  assert.match(architectMcpStatusPromptLines('en')[0], /Do not ask the owner for keys or numbers/);
  assert.match(architectMcpStatusPromptLines('ru')[0], /Не спрашивай у владельца ключи и номера/);
});

test('architectScopePromptLines mention single-only rule', () => {
  const scope = resolveArchitectProjectScope(['vabes'], PROJECTS);
  const ru = architectScopePromptLines('ru', scope).join(' ');
  assert.match(ru, /ТОЛЬКО/i);
});
