import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createLogTailCache, readTail, decodeLines } from './log-tail-cache.mjs';

// Reference: monitor.mjs tail()/decodeLines() before STATUS-PERF-1, verbatim.
const dec8 = new TextDecoder('utf-8', { fatal: true }); const dec1251 = new TextDecoder('windows-1251');
function refDecodeLines(buf) {
  const out = []; let start = 0;
  for (let i = 0; i <= buf.length; i++) {
    if (i === buf.length || buf[i] === 10) {
      const b = buf.subarray(start, i); start = i + 1;
      let t; try { t = dec8.decode(b); } catch { t = dec1251.decode(b); }
      out.push(t.replace(/\r$/, '').replace(/^﻿/, ''));
    }
  }
  return out;
}
function refTail(file, bytes = 96 * 1024) {
  try {
    const st = fs.statSync(file); const fd = fs.openSync(file, 'r');
    const len = Math.min(bytes, st.size); const buf = Buffer.alloc(len);
    fs.readSync(fd, buf, 0, len, st.size - len); fs.closeSync(fd);
    return { lines: refDecodeLines(buf), mtime: st.mtimeMs };
  } catch { return { lines: [], mtime: 0 }; }
}

const dirs = [];
const tmp = () => { const d = fs.mkdtempSync(path.join(os.tmpdir(), 'vabes-log-tail-')); dirs.push(d); return d; };
after(() => { for (const d of dirs) fs.rmSync(d, { recursive: true, force: true, maxRetries: 3 }); });

// Deterministic PRNG so a failure reproduces.
function rng(seed) { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 2 ** 32; }; }
const PIECES = [
  Buffer.from('2026-12-09T10:00:00+08:00 iteration 3 end exit=0 RESULT: IMPLEMENT X-1\n'),
  Buffer.from('строка по-русски — с тире\r\n'), Buffer.from('emoji 🦉 4-byte\n'), Buffer.from([0xef, 0xbb, 0xbf]),
  Buffer.from([0xcf, 0xf0, 0xe8, 0xe2, 0xe5, 0xf2, 0x0a]), // "Привет\n" in windows-1251
  Buffer.from('\n'), Buffer.from('\r\n'), Buffer.from('abc'), Buffer.from('é'), Buffer.from('x'.repeat(150)),
];
function chunk(r) {
  const parts = []; const n = 1 + Math.floor(r() * 4);
  for (let i = 0; i < n; i++) parts.push(PIECES[Math.floor(r() * PIECES.length)]);
  let b = Buffer.concat(parts);
  if (r() < 0.3) b = b.subarray(0, Math.max(1, Math.floor(r() * b.length))); // cut inside a line or a multi-byte char
  return b;
}
const WINDOWS = [1, 7, 64, 200, 4096, Number.MAX_SAFE_INTEGER];

test('cached tails equal the former full read across appends, window moves, rewrites and replacements', () => {
  for (const seed of [1, 2, 3, 4]) {
    const r = rng(seed); const dir = tmp(); const file = path.join(dir, 'loop.log');
    const cache = createLogTailCache({ maxWindowBytes: 1 << 20 });
    let mt = Date.now() / 1000 - 1000;
    for (let step = 0; step < 220; step++) {
      const op = r();
      if (op < 0.75) fs.appendFileSync(file, chunk(r));
      else if (op < 0.82) fs.writeFileSync(file, Buffer.concat([Buffer.from(`rewrite ${seed}-${step}\n`), chunk(r)])); // truncate in place
      else if (op < 0.88) { try { fs.unlinkSync(file); } catch {} fs.writeFileSync(file, `replaced ${seed}-${step}\n`); }
      else if (op < 0.93) { // same size, different bytes: only a new mtime reveals it
        const old = fs.existsSync(file) ? fs.readFileSync(file) : Buffer.alloc(0);
        fs.writeFileSync(file, Buffer.from(old.map((b) => (b === 0x41 ? 0x42 : 0x41)))); mt += 7; fs.utimesSync(file, mt, mt);
      } else if (op < 0.96) { try { fs.unlinkSync(file); } catch {} }
      for (const w of WINDOWS) assert.deepEqual(cache.tail(file, w), refTail(file, w), `seed ${seed} step ${step} window ${w}`);
    }
  }
});

test('an unchanged file returns the same object; growth reads only the unfinished line and the new bytes', () => {
  const dir = tmp(); const file = path.join(dir, 'loop.log');
  fs.writeFileSync(file, 'line one\n'.repeat(5000) + 'partial');
  let read = 0;
  const io = { ...fs, statSync: fs.statSync, openSync: fs.openSync, closeSync: fs.closeSync, readSync: (fd, buf, off, len, pos) => { const n = fs.readSync(fd, buf, off, len, pos); read += n; return n; } };
  const cache = createLogTailCache({ io });
  const a = cache.tail(file, 96 * 1024); assert.ok(read >= 45_000);
  read = 0; assert.equal(cache.tail(file, 96 * 1024), a); assert.equal(read, 0); assert.ok(cache.owns(a));
  fs.appendFileSync(file, ' end\nnew line\n');
  const b = cache.tail(file, 96 * 1024);
  assert.equal(read, 64 + ' end\nnew line\n'.length, 'the 64 guard bytes before the old end (they include "partial") and the new bytes');
  assert.deepEqual(b, refTail(file, 96 * 1024));
  assert.deepEqual(b.lines.slice(-3), ['partial end', 'new line', '']);
  assert.notEqual(b, a); assert.equal(a.lines.at(-1), 'partial', 'an earlier result is never mutated');
});

test('missing files, null paths and oversize windows behave like the former read', () => {
  const dir = tmp(); const file = path.join(dir, 'loop.log');
  const cache = createLogTailCache({ maxWindowBytes: 64 });
  assert.deepEqual(cache.tail(file, 100), { lines: [], mtime: 0 });
  assert.deepEqual(cache.tail(null, 100), { lines: [], mtime: 0 });
  fs.writeFileSync(file, 'a\n'.repeat(100));
  const big = cache.tail(file, 1000);
  assert.deepEqual(big, refTail(file, 1000));
  assert.notEqual(cache.tail(file, 1000), big, 'windows over maxWindowBytes are not cached'); assert.equal(cache.owns(big), false);
  assert.deepEqual(readTail(file, 9), refTail(file, 9));
  assert.deepEqual(decodeLines(Buffer.from('﻿a\r\nb')), ['a', 'b']);
});

test('the cache keeps at most maxEntries files', () => {
  const dir = tmp(); const cache = createLogTailCache({ maxEntries: 2 });
  for (const n of ['a', 'b', 'c', 'd']) { const f = path.join(dir, n); fs.writeFileSync(f, n + '\n'); cache.tail(f, 100); }
  assert.equal(cache.size(), 2);
});
