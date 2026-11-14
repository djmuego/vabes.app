import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildArchitectChannelArgs,
  normalizeArchitectMode,
  rejectsShellWithPromptArgv,
} from './architect-cli-mode.mjs';

test('unknown mode defaults to advice args', () => {
  assert.equal(normalizeArchitectMode('bogus'), 'advice');
  const advice = buildArchitectChannelArgs({ channel: 'cursor', mode: 'nope' });
  const work = buildArchitectChannelArgs({ channel: 'cursor', mode: 'work' });
  assert.ok(advice.includes('--mode'));
  assert.ok(advice.includes('ask'));
  assert.ok(work.includes('--auto-review'));
});

test('built arguments per provider and mode', () => {
  const claudeAdvice = buildArchitectChannelArgs({ channel: 'claude', mode: 'advice', mcpConfigPath: 'C:\\cfg.json' });
  assert.ok(claudeAdvice.includes('--restricted'));
  assert.ok(claudeAdvice.includes('--allowedTools'));
  const claudeWork = buildArchitectChannelArgs({ channel: 'claude', mode: 'work', mcpConfigPath: 'C:\\cfg.json' });
  assert.ok(claudeWork.includes('--permission-mode'));
  const codexAdvice = buildArchitectChannelArgs({ channel: 'codex', mode: 'advice' });
  assert.deepEqual(codexAdvice, ['exec', '--skip-git-repo-check', '--sandbox', 'read-only']);
  const codexWork = buildArchitectChannelArgs({ channel: 'codex', mode: 'work' });
  assert.ok(codexWork.includes('--approve-for-me'));
  const cursorAdvice = buildArchitectChannelArgs({ channel: 'cursor', mode: 'advice' });
  assert.ok(cursorAdvice.includes('--mode'));
  assert.ok(cursorAdvice.includes('ask'));
});

test('shell true with prompt argv is rejected', () => {
  assert.equal(rejectsShellWithPromptArgv({ shell: true, argv: ['-p', 'hello'] }), true);
  assert.equal(rejectsShellWithPromptArgv({ shell: false, argv: ['-p', 'hello'] }), false);
  assert.equal(rejectsShellWithPromptArgv({ shell: true, argv: ['--version'] }), false);
});