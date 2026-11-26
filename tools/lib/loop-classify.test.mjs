import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { classifyLogText } from './loop-classify.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const cursorPrompt = fs.readFileSync(
  path.join(root, 'tools/cursor-loop/lane-k-prompt.md'),
  'utf8',
).slice(0, 500);

test('codex usage limit message', () => {
  const body = `${cursorPrompt}\nagent output\nYou've hit your usage limit · try again at Dec 21st, 2026 8:11 PM\nRESULT: none\n`;
  assert.equal(classifyLogText(body), 'limit');
});

test('claude login expired message', () => {
  const body = `stdout\nFailed to authenticate: this login reached its time limit and cannot be renewed\n--- stderr ---\n`;
  assert.equal(classifyLogText(body), 'login');
});

test('session limit', () => {
  assert.equal(
    classifyLogText("You've hit your session limit · resets 7:10pm (Asia/Singapore)"),
    'limit',
  );
});

test('unavailable is network', () => {
  assert.equal(classifyLogText('something [unavailable] on request'), 'network');
});

test('ordinary run without result is none', () => {
  assert.equal(classifyLogText('iteration end\nsome tool output\n'), 'none');
});

test('repeated prompt with limit words does not classify as limit', () => {
  const duplicated = `${cursorPrompt.replace(/LANES/g, 'limit login LANES')}\n${cursorPrompt}\noutput only\nRESULT: IMPLEMENT foo\n`;
  assert.equal(classifyLogText(duplicated), 'none');
});

test('mutation: limit must beat prompt-only noise in tail after second prompt', () => {
  const duplicated = `${cursorPrompt}\n${cursorPrompt}\nYou've hit your usage limit\n`;
  assert.equal(classifyLogText(duplicated), 'limit');
});