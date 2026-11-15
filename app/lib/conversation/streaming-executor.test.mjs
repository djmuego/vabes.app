import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, it } from 'node:test';
import { createStreamingProviderExecutor } from './streaming-executor.mjs';
import { fixturePath } from './providers/test-helpers.mjs';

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
});