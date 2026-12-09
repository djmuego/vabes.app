import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createChatImageConnectionReader } from './chat-image-connection.mjs';

test('the codex CLI probe is awaited, so the async probe keeps the board responsive (AUTOSTART-1)', async () => {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'vabes-chat-image-conn-'));
  try {
    fs.writeFileSync(path.join(home, 'config.toml'), 'model = "gpt-fixture"\n');
    fs.writeFileSync(path.join(home, 'models_cache.json'), JSON.stringify({ fetched_at: new Date().toISOString(), models: [{ slug: 'gpt-fixture', input_modalities: ['text', 'image'] }] }));
    const calls = [];
    const read = createChatImageConnectionReader({
      home,
      probe: async (...args) => { calls.push(args); return { ok: true, executable: 'fixture-codex' }; },
      resolveCommand: async (exe) => ({ command: exe, prefix: [] }),
      run: async (_command, args) => ({ stdout: args[0] === 'exec' ? '  --image <FILE>\n  --ephemeral\n' : '', stderr: args[0] === 'login' ? 'Logged in using ChatGPT' : '' }),
    });
    const value = await read('codex');
    assert.deepEqual(calls, [['codex', 'ru']]);
    assert.equal(value.executable, 'fixture-codex');
    assert.equal(value.imageFlag, true);
    assert.equal(value.authMode, 'chatgpt');
    assert.deepEqual(value.inputModalities, ['text', 'image']);
  } finally {
    fs.rmSync(home, { recursive: true, force: true });
  }
});
