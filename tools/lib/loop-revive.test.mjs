import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { laneRunning, reviveSiblings } from './loop-revive.mjs';

function tmpSibling(name) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'loop-revive-'));
  const dir = path.join(root, name);
  fs.mkdirSync(path.join(dir, 'logs'), { recursive: true });
  return { root, dir };
}

function formatLocal(d) {
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`;
}

function deadLogLine(ageMin = 10) {
  const t = new Date(Date.now() - ageMin * 60 * 1000);
  return `${formatLocal(t)} iteration 1 end RESULT: IDLE`;
}

function staleLogFile(dir, lastLine) {
  const logPath = path.join(dir, 'logs', 'loop.log');
  fs.writeFileSync(logPath, `${lastLine}\n`);
  const old = Date.now() - 10 * 60 * 1000;
  fs.utimesSync(logPath, old / 1000, old / 1000);
}

test('default isAlive skips living pid without injected deps', () => {
  const { root, dir } = tmpSibling('peer');
  fs.writeFileSync(path.join(dir, 'loop.pid'), String(process.pid));
  staleLogFile(dir, deadLogLine());
  const writes = [];
  const out = reviveSiblings(
    { self: 'x', siblings: [dir] },
    { writeFile: (p) => writes.push(p) },
  );
  assert.equal(out.length, 0);
  assert.equal(writes.length, 0);
  fs.rmSync(root, { recursive: true, force: true });
});

test('running sibling — nothing written', () => {
  const { root, dir } = tmpSibling('peer');
  fs.writeFileSync(path.join(dir, 'loop.pid'), '42');
  fs.writeFileSync(path.join(dir, 'logs', 'loop.log'), `${deadLogLine()} still working\n`);
  const writes = [];
  const out = reviveSiblings(
    { self: 'cursor-loop', siblings: [dir] },
    {
      isAlive: (pid) => pid === 42,
      writeFile: (p, d) => writes.push(p),
    },
  );
  assert.equal(out.length, 0);
  assert.equal(writes.length, 0);
  fs.rmSync(root, { recursive: true, force: true });
});

test('dead by pid — RESTART and revive.json', () => {
  const { root, dir } = tmpSibling('peer');
  fs.writeFileSync(path.join(dir, 'loop.pid'), '99');
  const last = deadLogLine();
  fs.writeFileSync(path.join(dir, 'logs', 'loop.log'), last + '\n');
  const now = Date.now();
  const written = new Map();
  const out = reviveSiblings(
    { self: 'cursor-loop', siblings: [dir], maxPerDay: 8, minGapMinutes: 20 },
    {
      now: () => now,
      isAlive: () => false,
      writeFile: (p, d) => written.set(p, d),
    },
  );
  assert.equal(out.length, 1);
  assert.match(out[0], /revived peer:/);
  const restart = written.get(path.join(dir, 'RESTART'));
  assert(restart);
  assert.match(restart, /^revive by cursor-loop /);
  assert.ok(restart.split('\n')[0].length <= 60);
  fs.rmSync(root, { recursive: true, force: true });
});

test('STOP present — blocked; without STOP sibling revives', () => {
  const { root, dir } = tmpSibling('peer');
  const last = deadLogLine();
  staleLogFile(dir, last);
  fs.writeFileSync(path.join(dir, 'STOP'), 'HOLD');
  const writesStop = [];
  reviveSiblings(
    { self: 'x', siblings: [dir], minGapMinutes: 0 },
    { now: () => Date.now(), isAlive: () => false, writeFile: (p) => writesStop.push(p) },
  );
  assert.equal(writesStop.length, 0);
  fs.unlinkSync(path.join(dir, 'STOP'));
  const writesOk = [];
  const out = reviveSiblings(
    { self: 'x', siblings: [dir], minGapMinutes: 0 },
    { now: () => Date.now(), isAlive: () => false, writeFile: (p) => writesOk.push(p) },
  );
  assert.equal(out.length, 1);
  assert.equal(writesOk.length, 2);
  fs.rmSync(root, { recursive: true, force: true });
});

test('RESTART already present — nothing', () => {
  const { root, dir } = tmpSibling('peer');
  fs.writeFileSync(path.join(dir, 'RESTART'), 'pending\n');
  staleLogFile(dir, deadLogLine());
  const writes = [];
  reviveSiblings(
    { self: 'x', siblings: [dir] },
    { now: () => Date.now(), isAlive: () => false, writeFile: (p) => writes.push(p) },
  );
  assert.equal(writes.length, 0);
  fs.rmSync(root, { recursive: true, force: true });
});

test('STOP file found in last three lines — nothing', () => {
  const { root, dir } = tmpSibling('peer');
  staleLogFile(dir, `${deadLogLine()}\nSTOP file found - exiting.`);
  const writes = [];
  reviveSiblings(
    { self: 'x', siblings: [dir] },
    { now: () => Date.now(), isAlive: () => false, writeFile: (p) => writes.push(p) },
  );
  assert.equal(writes.length, 0);
  fs.rmSync(root, { recursive: true, force: true });
});

test('last line two minutes old — skip', () => {
  const { root, dir } = tmpSibling('peer');
  const t = formatLocal(new Date(Date.now() - 2 * 60 * 1000));
  fs.writeFileSync(path.join(dir, 'logs', 'loop.log'), `${t} loop finished\n`);
  const writes = [];
  reviveSiblings(
    { self: 'x', siblings: [dir], minGapMinutes: 0 },
    { now: () => Date.now(), isAlive: () => false, writeFile: (p) => writes.push(p) },
  );
  assert.equal(writes.length, 0);
  fs.rmSync(root, { recursive: true, force: true });
});

test('ninth revival in 24h — skip; eighth still revives', () => {
  const { root, dir } = tmpSibling('peer');
  staleLogFile(dir, deadLogLine());
  const now = Date.now();
  const eight = Array.from({ length: 8 }, (_, i) => ({ t: now - i * 1000, by: 'a', last: 'x' }));
  fs.writeFileSync(path.join(dir, 'revive.json'), JSON.stringify(eight));
  const writesCap = [];
  reviveSiblings(
    { self: 'x', siblings: [dir], maxPerDay: 8, minGapMinutes: 0 },
    { now: () => now, isAlive: () => false, writeFile: (p) => writesCap.push(p) },
  );
  assert.equal(writesCap.length, 0);
  const seven = eight.slice(0, 7);
  fs.writeFileSync(path.join(dir, 'revive.json'), JSON.stringify(seven));
  const writesOk = [];
  const out = reviveSiblings(
    { self: 'x', siblings: [dir], maxPerDay: 8, minGapMinutes: 0 },
    { now: () => now, isAlive: () => false, writeFile: (p) => writesOk.push(p) },
  );
  assert.equal(out.length, 1);
  assert.equal(writesOk.length, 2);
  fs.rmSync(root, { recursive: true, force: true });
});

test('min gap 20 min — second revival blocked; after gap revives', () => {
  const { root, dir } = tmpSibling('peer');
  staleLogFile(dir, deadLogLine());
  const now = Date.now();
  fs.writeFileSync(path.join(dir, 'revive.json'), JSON.stringify([{ t: now - 10 * 60 * 1000, by: 'a', last: 'x' }]));
  const writesGap = [];
  reviveSiblings(
    { self: 'x', siblings: [dir], minGapMinutes: 20 },
    { now: () => now, isAlive: () => false, writeFile: (p) => writesGap.push(p) },
  );
  assert.equal(writesGap.length, 0);
  fs.writeFileSync(path.join(dir, 'revive.json'), JSON.stringify([{ t: now - 25 * 60 * 1000, by: 'a', last: 'x' }]));
  const writesOk = [];
  const out = reviveSiblings(
    { self: 'x', siblings: [dir], minGapMinutes: 20 },
    { now: () => now, isAlive: () => false, writeFile: (p) => writesOk.push(p) },
  );
  assert.equal(out.length, 1);
  assert.equal(writesOk.length, 2);
  fs.rmSync(root, { recursive: true, force: true });
});

test('two siblings revive only dead one', () => {
  const a = tmpSibling('live');
  const b = tmpSibling('dead');
  fs.writeFileSync(path.join(a.dir, 'loop.pid'), '1');
  fs.writeFileSync(path.join(a.dir, 'logs', 'loop.log'), `${deadLogLine()} ok\n`);
  fs.writeFileSync(path.join(b.dir, 'loop.pid'), '2');
  staleLogFile(b.dir, `${deadLogLine(15)} loop finished`);
  const written = [];
  const out = reviveSiblings(
    { self: 'cursor-loop', siblings: [a.dir, b.dir] },
    { isAlive: (pid) => pid === 1, writeFile: (p) => written.push(p) },
  );
  assert.equal(out.length, 1);
  assert.match(out[0], /dead/);
  assert.equal(written.filter((p) => p.includes('dead')).length, 2);
  fs.rmSync(a.root, { recursive: true, force: true });
  fs.rmSync(b.root, { recursive: true, force: true });
});

test('laneRunning uses log line while pid lives', () => {
  const { root, dir } = tmpSibling('peer');
  fs.writeFileSync(path.join(dir, 'loop.pid'), '7');
  fs.writeFileSync(path.join(dir, 'logs', 'loop.log'), `${deadLogLine()}\nloop finished\n`);
  assert.equal(laneRunning(dir, { isAlive: () => true }), false);
  fs.rmSync(root, { recursive: true, force: true });
});