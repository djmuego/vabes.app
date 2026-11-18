import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { parseClaudeLine } from './parse-claude.mjs';
import { parseCodexLine } from './parse-codex.mjs';
import { parseCursorLine } from './parse-cursor.mjs';
import { fixturePath, parseFixtureLines } from './test-helpers.mjs';
import { runClaudeAdapter } from './claude.mjs';
import { runCodexAdapter } from './codex.mjs';
import { runCursorAdapter } from './cursor.mjs';

describe('provider parsers fixtures', () => {
  it('claude synthetic → unified events and binding', () => {
    const { state, events } = parseFixtureLines(fixturePath('claude-ok.synthetic.ndjson'), parseClaudeLine);
    assert.equal(state.text, 'OK');
    assert.equal(state.sessionId, '00000000-0000-4000-8000-000000000001');
    assert.ok(events.some((e) => e.type === 'final' && e.text === 'OK'));
  });

  it('cursor synthetic → incremental text', () => {
    const { state, events } = parseFixtureLines(fixturePath('cursor-ok.synthetic.ndjson'), parseCursorLine);
    assert.equal(state.text, 'OK');
    assert.ok(events.filter((e) => e.type === 'delta').length >= 2);
  });

  it('codex limit synthetic → error event', () => {
    const { events } = parseFixtureLines(fixturePath('codex-fail-limit.synthetic.ndjson'), parseCodexLine);
    assert.ok(events.some((e) => e.type === 'error'));
  });
});

describe('adapter run with injected spawn', () => {
  it('claude fixture end-to-end', async () => {
    const events = [];
    const out = await runClaudeAdapter({
      cwd: process.cwd(),
      prompt: 'Reply with OK',
      binding: {},
      onEvent: (e) => events.push(e),
      deps: {
        command: 'fake',
        commandArgs: [],
        async runSpawnStream(input) {
          const raw = await import('node:fs/promises').then((m) => m.readFile(fixturePath('claude-ok.synthetic.ndjson'), 'utf8'));
          for (const line of raw.split(/\r?\n/)) {
            if (line.trim()) input.onStdout(`${line}\n`);
            input.onActivity?.();
          }
          return { exitCode: 0, signal: null, stderrTail: '', killed: null };
        },
      },
    });
    assert.equal(out.ok, true);
    assert.equal(out.text, 'OK');
    assert.equal(out.binding.sessionId, '00000000-0000-4000-8000-000000000001');
    assert.ok(events.some((e) => e.type === 'status'));
  });

  it('codex uses last message when streaming pending', async () => {
    const out = await runCodexAdapter({
      cwd: process.cwd(),
      prompt: 'Reply with OK',
      binding: {},
      deps: {
        command: 'fake',
        commandArgs: [],
        lastMessage: 'OK',
        async runSpawnStream(input) {
          const raw = await import('node:fs/promises').then((m) => m.readFile(fixturePath('codex-ok.synthetic.ndjson'), 'utf8'));
          for (const line of raw.split(/\r?\n/)) {
            if (line.trim()) input.onStdout(`${line}\n`);
          }
          return { exitCode: 0, signal: null, stderrTail: '', killed: null };
        },
      },
    });
    assert.equal(out.ok, true);
    assert.equal(out.text, 'OK');
    assert.equal(out.binding.threadId, 'thread-synthetic-ok');
  });

  it('cursor fixture extracts chat binding', async () => {
    const out = await runCursorAdapter({
      cwd: process.cwd(),
      prompt: 'Reply with OK',
      binding: {},
      deps: {
        command: 'fake',
        commandArgs: [],
        async runCreateChatStream(input) {
          input.onStdout('chat-synthetic-001\n');
          return { exitCode: 0, signal: null, stderrTail: '', killed: null };
        },
        async runSpawnStream(input) {
          const raw = await import('node:fs/promises').then((m) => m.readFile(fixturePath('cursor-ok.synthetic.ndjson'), 'utf8'));
          for (const line of raw.split(/\r?\n/)) {
            if (line.trim()) input.onStdout(`${line}\n`);
          }
          return { exitCode: 0, signal: null, stderrTail: '', killed: null };
        },
      },
    });
    assert.equal(out.ok, true);
    assert.equal(out.binding.chatId, 'chat-synthetic-001');
  });
});