/** Tail readers for lane logs: a plain full read and an incremental cache that re-reads only appended bytes. */
import fs from 'node:fs';

const dec8 = new TextDecoder('utf-8', { fatal: true });
const dec1251 = new TextDecoder('windows-1251');
const NL = 10;

/** One string per '\n'-separated segment; UTF-8 with a windows-1251 fallback per line; strips '\r' and a BOM. */
export function decodeLine(b) {
  let t; try { t = dec8.decode(b); } catch { t = dec1251.decode(b); }
  return t.replace(/\r$/, '').replace(/^﻿/, '');
}

export function decodeLines(buf) {
  const out = []; let start = 0;
  for (let i = 0; i <= buf.length; i++) {
    if (i === buf.length || buf[i] === NL) { out.push(decodeLine(buf.subarray(start, i))); start = i + 1; }
  }
  return out;
}

const EMPTY = () => ({ lines: [], mtime: 0 });

function readRange(io, file, from, to) {
  const fd = io.openSync(file, 'r');
  try { const buf = Buffer.alloc(to - from); const n = io.readSync(fd, buf, 0, buf.length, from); return n === buf.length ? buf : buf.subarray(0, n); }
  finally { io.closeSync(fd); }
}

/** The last `bytes` bytes of a file as decoded lines (uncached). */
export function readTail(file, bytes = 96 * 1024, io = fs) {
  try {
    const st = io.statSync(file);
    const len = Math.min(bytes, st.size);
    return { lines: decodeLines(readRange(io, file, st.size - len, st.size)), mtime: st.mtimeMs };
  } catch { return EMPTY(); }
}

/**
 * Same result as readTail, cached per file and window. While size and mtime are unchanged the same result object is
 * returned; when the file only grew, just the bytes from the start of the last (unfinished) line are read, plus up to
 * GUARD bytes before the old end, which must still match (else the file was rewritten in place and is read in full).
 * shortcut: a rewrite that keeps size and mtime, or regrows past the old end with the same last GUARD bytes, is not
 * noticed; loop logs are append-only and NTFS mtime has 100 ns resolution. Upgrade to a content hash if that matters.
 */
const GUARD = 64;
export function createLogTailCache({ maxEntries = 256, maxWindowBytes = 1 << 20, io = fs } = {}) {
  const entries = new Map(); const owned = new WeakSet(); // results held by an entry; uncached reads are never in it

  function put(key, e) {
    entries.delete(key); entries.set(key, e);
    if (entries.size > maxEntries) entries.delete(entries.keys().next().value);
    return e.result;
  }

  // Segments of `buf` (absolute offset `at`) as parallel offsets/lines arrays.
  function split(buf, at) {
    const offs = [], lines = []; let start = 0;
    for (let i = 0; i <= buf.length; i++) {
      if (i === buf.length || buf[i] === NL) { offs.push(at + start); lines.push(decodeLine(buf.subarray(start, i))); start = i + 1; }
    }
    return { offs, lines };
  }

  function full(key, file, st, bytes) {
    const from = st.size - Math.min(bytes, st.size);
    const buf = readRange(io, file, from, st.size);
    if (buf.length !== st.size - from) return { lines: decodeLines(buf), mtime: st.mtimeMs };
    const { offs, lines } = split(buf, from);
    return put(key, entry(st, offs, lines, buf));
  }

  // `buf` ends at st.size; its last GUARD bytes are compared on the next growth to tell an append from a rewrite.
  function entry(st, offs, lines, buf) {
    const result = { lines, mtime: st.mtimeMs }; owned.add(result);
    return { size: st.size, mtimeMs: st.mtimeMs, ino: st.ino, birth: st.birthtimeMs, offs, lines, guard: Buffer.from(buf.subarray(Math.max(0, buf.length - GUARD))), result };
  }

  function grow(key, file, st, bytes, e) {
    const L = e.offs.at(-1); const W = Math.max(0, st.size - bytes); const G = e.size - e.guard.length;
    if (W > L) return null;
    const base = Math.min(L, G);
    const buf = readRange(io, file, base, st.size);
    if (buf.length !== st.size - base || !buf.subarray(G - base, e.size - base).equals(e.guard)) return null;
    const add = split(buf.subarray(L - base), L);
    const offs = e.offs.slice(0, -1).concat(add.offs); const lines = e.lines.slice(0, -1).concat(add.lines);
    let j = 0; while (j + 1 < offs.length && offs[j + 1] <= W) j++;
    if (j || offs[0] < W) {
      offs.splice(0, j); lines.splice(0, j);
      if (offs[0] < W) {
        const end = offs.length > 1 ? offs[1] - 1 : st.size;
        lines[0] = decodeLine(offs[0] >= base ? buf.subarray(W - base, end - base) : readRange(io, file, W, end));
        offs[0] = W;
      }
    }
    return put(key, entry(st, offs, lines, buf));
  }

  return {
    tail(file, bytes = 96 * 1024) {
      let st;
      try { st = io.statSync(file, { throwIfNoEntry: false }); } catch { return EMPTY(); }
      if (!st) return EMPTY();
      const whole = bytes >= st.size;
      if (whole ? st.size > maxWindowBytes : bytes > maxWindowBytes) return readTail(file, bytes, io);
      const key = whole ? file : file + '|' + bytes; const span = whole ? Infinity : bytes;
      const e = entries.get(key);
      try {
        if (e && e.ino === st.ino && e.birth === st.birthtimeMs) {
          if (e.size === st.size && e.mtimeMs === st.mtimeMs) return put(key, e);
          if (st.size > e.size) { const r = grow(key, file, st, span, e); if (r) return r; }
        }
        return full(key, file, st, span);
      } catch { entries.delete(key); return EMPTY(); }
    },
    size: () => entries.size,
    /** True for a result this cache may return again unchanged; memoize work on a result only then. */
    owns: (r) => owned.has(r),
  };
}
