import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const FIXTURES = path.dirname(fileURLToPath(import.meta.url));

export function fixturePath(name) {
  return path.join(FIXTURES, 'fixtures', name);
}

export function fakeSpawnFromFile(ndjsonPath, { delayMs = 0, lastMessage = '' } = {}) {
  return async (input) => {
    const raw = fs.readFileSync(ndjsonPath, 'utf8');
    let idx = 0;
    const child = {
      pid: 4242 + idx,
      stdin: { write() {}, end() {} },
      on() {},
      kill() {},
    };
    setTimeout(() => {}, 0);
    return new Promise((resolve) => {
      const chunks = raw.match(/[^\n]+\n?/g) || [];
      let i = 0;
      const tick = () => {
        if (i < chunks.length) {
          input.onStdout?.(chunks[i]);
          input.onActivity?.();
          i += 1;
          setTimeout(tick, delayMs);
          return;
        }
        resolve({
          exitCode: 0,
          signal: null,
          stderrTail: '',
          killed: null,
        });
      };
      if (input.spawnImpl) {
        input.spawnImpl = undefined;
      }
      tick();
    });
  };
}

export function makeRunSpawnFromFile(ndjsonPath, lastMessage) {
  return async (input) => {
    await fakeSpawnFromFile(ndjsonPath)(input);
    return {
      exitCode: 0,
      signal: null,
      stderrTail: '',
      killed: null,
    };
  };
}

export function parseFixtureLines(ndjsonPath, parseLine) {
  const state = {};
  const events = [];
  const emit = (e) => events.push(e);
  for (const line of fs.readFileSync(ndjsonPath, 'utf8').split(/\r?\n/)) {
    if (!line.trim()) continue;
    parseLine(JSON.parse(line), state, emit);
  }
  return { state, events };
}