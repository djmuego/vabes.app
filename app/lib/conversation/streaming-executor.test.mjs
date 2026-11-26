import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, it } from 'node:test';
import { createStreamingProviderExecutor } from './streaming-executor.mjs';
import { fixturePath } from './providers/test-helpers.mjs';

const CHAT_ID = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';
const SESSION_ID = '00000000-0000-4000-8000-000000000001';

describe('streaming executor', () => {
  it('delegates to injected adapter deps', async () => {
    const exec = createStreamingProviderExecutor({
      dispatchDir: path.dirname(fileURLToPath(import.meta.url)),
      adapterDeps: {
        command: 'fake',
        commandArgs: [],
        async runSpawnStream(input) {
          const fs = await import('node:fs/promises');
          const raw = await fs.readFile(fixturePath('claude-ok.synthetic.ndjson'), 'utf8');
          for (const line of raw.split(/\r?\n/)) {
            if (line.trim()) input.onStdout(`${line}\n`);
          }
          return { exitCode: 0, signal: null, stderrTail: '', killed: null };
        },
      },
      settings: () => ({}),
    });
    const deltas = [];
    const out = await exec({
      provider: 'claude',
      text: 'hi',
      mode: 'advice',
      power: 'balanced',
    }, (evt) => deltas.push(evt));
    assert.equal(out.ok, true);
    assert.equal(out.reply, 'OK');
    assert.ok(deltas.some((e) => e.type === 'assistant.delta'));
  });

  it('claude job receives legacy session binding from disk', async () => {
    const root = await fs.mkdtemp(path.join(os.tmpdir(), 'vabes-stream-exec-'));
    const dispatchDir = path.join(root, '.dispatch');
    const identity = { project: 'demo', thread: 'architect', chatId: CHAT_ID };
    const sessions = path.join(root, 'claude-chat-sessions');
    await fs.mkdir(sessions, { recursive: true });
    const key = `${identity.project}|${identity.thread}|${identity.chatId}`.toLowerCase();
    const hash = crypto.createHash('sha256').update(key).digest('hex');
    await fs.writeFile(path.join(sessions, `${hash}.json`), JSON.stringify({
      v: 1,
      project: identity.project,
      thread: identity.thread,
      chatId: identity.chatId,
      sessionId: SESSION_ID,
    }), 'utf8');

    let observedResume = false;
    const exec = createStreamingProviderExecutor({
      dispatchDir,
      legacySessionRoot: root,
      adapterDeps: {
        command: 'fake',
        async runSpawnStream(input) {
          observedResume = input.args.includes('--resume')
            && input.args.includes(SESSION_ID);
          const raw = await fs.readFile(fixturePath('claude-ok.synthetic.ndjson'), 'utf8');
          for (const line of raw.split(/\r?\n/)) {
            if (line.trim()) input.onStdout(`${line}\n`);
          }
          return { exitCode: 0, signal: null, stderrTail: '', killed: null };
        },
      },
      settings: () => ({}),
    });
    const out = await exec({
      provider: 'claude',
      text: 'hi',
      mode: 'advice',
      power: 'balanced',
      project: identity.project,
      thread: identity.thread,
      chatId: CHAT_ID,
    });
    assert.equal(out.ok, true);
    assert.equal(observedResume, true);
  });
});