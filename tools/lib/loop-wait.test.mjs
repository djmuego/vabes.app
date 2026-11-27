import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { waitLoop } from './loop-wait.mjs';

const loopWaitCli = fileURLToPath(new URL('./loop-wait.mjs', import.meta.url));
const nodeExe = process.execPath;

function tmpDir() {
  return fs.mkdtempSync(path.join(os.tmpdir(), 'loop-wait-'));
}

test('times out with code 0', async () => {
  let t = 0;
  const r = await waitLoop({ minutes: 1, stepSeconds: 0.001 }, {
    now: () => t,
    sleep: async (ms) => { t += ms; },
  });
  assert.equal(r.code, 0);
});

test('stop file yields code 12', async () => {
  const dir = tmpDir();
  const stop = path.join(dir, 'STOP');
  fs.writeFileSync(stop, '1');
  let step = 0;
  const r = await waitLoop({ minutes: 5, stopFile: stop, stepSeconds: 0.001 }, {
    now: () => step * 50,
    sleep: async () => { step++; },
  });
  assert.equal(r.code, 12);
});

test('watch file size change wakes', async () => {
  const dir = tmpDir();
  const watch = path.join(dir, 'q.md');
  fs.writeFileSync(watch, 'a');
  const st0 = fs.statSync(watch);
  let step = 0;
  const r = await waitLoop(
    { minutes: 5, watchFiles: [watch], stepSeconds: 0.001 },
    {
      now: () => step,
      sleep: async () => {
        step++;
        if (step === 2) fs.writeFileSync(watch, 'ab');
      },
      stat: (p) => {
        if (step >= 2) return fs.statSync(p);
        return st0;
      },
    },
  );
  assert.equal(r.code, 10);
  assert.match(r.line, /woke: q\.md/);
});

test('watch file appeared and gone', async () => {
  const dir = tmpDir();
  const watch = path.join(dir, 'gone.md');
  let step = 0;
  const r = await waitLoop(
    { minutes: 5, watchFiles: [watch], stepSeconds: 0.001 },
    {
      now: () => step,
      sleep: async () => {
        step++;
        if (step === 1) fs.writeFileSync(watch, 'x');
      },
    },
  );
  assert.equal(r.code, 10);
});

test('board append without pattern match times out', async () => {
  const dir = tmpDir();
  const board = path.join(dir, 'BOARD.md');
  fs.writeFileSync(board, '- old line\n');
  let step = 0;
  const r = await waitLoop(
    {
      minutes: 5,
      boardFile: board,
      boardPattern: / (READY|VERDICT) /,
      stepSeconds: 0.001,
    },
    {
      now: () => step,
      sleep: async () => {
        step++;
        if (step === 2) fs.appendFileSync(board, '- NOTE only, no keywords\n');
      },
    },
  );
  assert.equal(r.code, 0);
});

test('board pattern match on new line', async () => {
  const dir = tmpDir();
  const board = path.join(dir, 'BOARD.md');
  fs.writeFileSync(board, '- old line\n');
  let step = 0;
  const r = await waitLoop(
    {
      minutes: 5,
      boardFile: board,
      boardPattern: / (READY|VERDICT) /,
      stepSeconds: 0.001,
    },
    {
      now: () => step,
      sleep: async () => {
        step++;
        if (step === 2) fs.appendFileSync(board, '- 2026 READY task foo\n');
      },
    },
  );
  assert.equal(r.code, 11);
  assert.match(r.line, /woke: board/);
});

test('board line split across steps with cyrillic', async () => {
  const dir = tmpDir();
  const board = path.join(dir, 'BOARD.md');
  fs.writeFileSync(board, '');
  let step = 0;
  const r = await waitLoop(
    {
      minutes: 5,
      boardFile: board,
      boardPattern: / VERDICT /,
      stepSeconds: 0.001,
    },
    {
      now: () => step,
      sleep: async () => {
        step++;
        if (step === 1) fs.appendFileSync(board, '- line with и');
        if (step === 2) fs.appendFileSync(board, ' middle VERDICT GO\n');
      },
    },
  );
  assert.equal(r.code, 11);
});

test('board shrink resets without wake', async () => {
  const dir = tmpDir();
  const board = path.join(dir, 'BOARD.md');
  fs.writeFileSync(board, '- long line VERDICT hidden\n');
  let step = 0;
  const r = await waitLoop(
    {
      minutes: 0.0001,
      boardFile: board,
      boardPattern: / VERDICT /,
      stepSeconds: 0.001,
    },
    {
      now: () => {
        step++;
        return step * 50;
      },
      sleep: async () => {
        if (step === 2) fs.writeFileSync(board, '- short\n');
      },
    },
  );
  assert.equal(r.code, 0);
});

test('invalid minutes returns 2', async () => {
  const r = await waitLoop({ minutes: NaN });
  assert.equal(r.code, 2);
});

test('invalid regex returns 2', async () => {
  const r = await waitLoop({ minutes: 1, boardPattern: '[', stepSeconds: 0.001 }, {
    now: () => 0,
    sleep: async () => {},
  });
  assert.equal(r.code, 2);
});

test('stop file created mid-wait yields 12', async () => {
  const dir = tmpDir();
  const stop = path.join(dir, 'STOP');
  let step = 0;
  const r = await waitLoop(
    { minutes: 5, stopFile: stop, stepSeconds: 0.001 },
    {
      now: () => step * 50,
      sleep: async () => {
        step++;
        if (step === 3) fs.writeFileSync(stop, '1');
      },
      exists: (p) => {
        if (p === stop && step < 3) return false;
        try {
          fs.accessSync(p);
          return true;
        } catch {
          return false;
        }
      },
    },
  );
  assert.equal(r.code, 12);
});

test('cli invalid board pattern exits 2', () => {
  const r = spawnSync(nodeExe, [
    loopWaitCli,
    '--minutes',
    '1',
    '--board-pattern',
    '[',
  ], { timeout: 5000 });
  assert.equal(r.status, 2);
});

test('unreadable watch file is skipped', async () => {
  const dir = tmpDir();
  const board = path.join(dir, 'BOARD.md');
  fs.writeFileSync(board, 'x\n');
  let step = 0;
  const r = await waitLoop(
    {
      minutes: 0.0001,
      watchFiles: [path.join(dir, 'missing.md')],
      boardFile: board,
      stepSeconds: 0.001,
    },
    {
      now: () => { step++; return step * 1000; },
      sleep: async () => {},
    },
  );
  assert.equal(r.code, 0);
});

test('revive-every 5 min fires twice in 11 min wait', async () => {
  let t = 0;
  let calls = 0;
  const deps = {
    now: () => t,
    sleep: async (ms) => {
      const at = t;
      if (at >= 5 * 60 * 1000 && at < 6 * 60 * 1000) calls++;
      if (at >= 10 * 60 * 1000 && at < 11 * 60 * 1000) calls++;
      t += ms;
    },
    exists: () => false,
  };
  await waitLoop(
    {
      minutes: 11,
      stepSeconds: 60,
      reviveEveryMinutes: 5,
      reviveSelf: 'cursor-loop',
      reviveSiblings: [path.join(os.tmpdir(), 'no-such-loop')],
    },
    deps,
  );
  assert.equal(calls, 2);
});