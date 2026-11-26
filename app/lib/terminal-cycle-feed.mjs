import fs from 'node:fs/promises';
import path from 'node:path';

const READ_LIMIT = 64 * 1024;
const CHECKPOINT_LIMIT = 128;
const PROCESS_OUTPUT_LIMIT = 256 * 1024;
const ITERATION_LOG = /^iteration-\d+(?:-\d+)?\.log$/;
const LOOP_LINE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\s/;
const utf8 = new TextDecoder('utf-8', { fatal: true });
const legacy = new TextDecoder('windows-1251');

async function candidates(folder, now) {
  const days = new Set([now, now - 86_400_000].map(t => new Date(t).toLocaleDateString('sv-SE')));
  const paths = [];
  for (const day of days) {
    const dir = path.join(folder, day);
    try {
      if (!(await fs.lstat(dir)).isDirectory()) continue;
      const entries = await fs.readdir(dir, { withFileTypes: true });
      for (const entry of entries) {
        if (entry.isFile() && ITERATION_LOG.test(entry.name)) paths.push(path.join(dir, entry.name));
      }
    } catch {}
  }
  return paths.sort();
}

async function fileInfo(file) {
  try {
    const info = await fs.lstat(file);
    return info.isFile() ? info : null;
  } catch { return null; }
}

function cursor(info, offset = info?.size ?? 0) {
  return { offset, info, checkpoints: null, pending: Buffer.alloc(0), discarding: false };
}

function decode(data) {
  try { return utf8.decode(data); } catch { return legacy.decode(data); }
}

function sanitize(text, mask) {
  return mask(text
    .replace(/\x1b\][^\x07\x1b]*(?:\x07|\x1b\\)/g, '')
    .replace(/\x1b\[[0-?]*[ -/]*[@-~]/g, '')
    .replace(/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f-\x9f]/g, ''))
    .replace(/\r\n?/g, '\n')
    .replace(/\n/g, '\r\n');
}

function sameFile(first, second) {
  return !!first && !!second && first.dev === second.dev && first.ino === second.ino
    && first.birthtimeMs === second.birthtimeMs;
}

async function readBytes(handle, position, count) {
  const bytes = Buffer.alloc(count);
  const { bytesRead } = await handle.read(bytes, 0, count, position);
  return bytes.subarray(0, bytesRead);
}

async function checkpointsAt(handle, offset) {
  if (!offset) return null;
  const count = Math.min(CHECKPOINT_LIMIT, offset);
  const head = await readBytes(handle, 0, count);
  const tail = offset === count ? head : await readBytes(handle, offset - count, count);
  return { head, tail };
}

async function snapshotCursor(file, info, offset) {
  const state = cursor(info, offset);
  if (!state.offset) return state;
  let handle;
  try {
    handle = await fs.open(file, 'r');
    if (!sameFile(info, await handle.stat())) return state;
    state.checkpoints = await checkpointsAt(handle, state.offset);
    // A tail or a pre-launch baseline can start in the middle of a line.
    state.discarding = state.checkpoints.tail.at(-1) !== 10;
  } catch {}
  finally { await handle?.close().catch(() => {}); }
  return state;
}

function readLines(state, bytes, flush) {
  if (state.discarding) {
    const newline = bytes.indexOf(10);
    if (newline < 0) return '';
    bytes = bytes.subarray(newline + 1);
    state.discarding = false;
  }
  state.pending = Buffer.concat([state.pending, bytes]);
  const end = flush ? state.pending.length : state.pending.lastIndexOf(10) + 1;
  const text = decode(state.pending.subarray(0, end));
  state.pending = state.pending.subarray(end);
  if (state.pending.length >= READ_LIMIT) {
    state.pending = Buffer.alloc(0);
    state.discarding = true;
    return text + '[output line omitted]\n';
  }
  return text;
}

async function readUpdate(file, state, flush) {
  const info = await fileInfo(file);
  if (!info) return '';
  if (sameFile(info, state.info) && info.size === state.offset
      && info.mtimeMs === state.info.mtimeMs && info.ctimeMs === state.info.ctimeMs) {
    return flush ? readLines(state, Buffer.alloc(0), true) : '';
  }
  let handle;
  try {
    handle = await fs.open(file, 'r');
    const current = await handle.stat();
    if (!sameFile(current, info)) return '';
    if (!sameFile(current, state.info) || current.size < state.offset) {
      Object.assign(state, cursor(current, 0));
    } else if (state.checkpoints) {
      // A rewrite can preserve the inode and regrow past the previous offset.
      // A metadata-only touch leaves both checkpoints intact.
      const { head, tail } = await checkpointsAt(handle, state.offset);
      if (!head.equals(state.checkpoints.head) || !tail.equals(state.checkpoints.tail)) {
        Object.assign(state, cursor(current, 0));
      }
    }
    let start = state.offset;
    let notice = '';
    if (flush && current.size - start > READ_LIMIT) {
      start = current.size - READ_LIMIT;
      state.discarding = (await readBytes(handle, start - 1, 1))[0] !== 10;
      state.pending = Buffer.alloc(0);
      notice = '[earlier output omitted]\n';
    }
    const count = Math.min(READ_LIMIT, current.size - start);
    const bytes = count ? await readBytes(handle, start, count) : Buffer.alloc(0);
    const offset = start + bytes.length;
    const checkpoints = offset === state.offset ? state.checkpoints : await checkpointsAt(handle, offset);
    Object.assign(state, { offset, info: current, checkpoints });
    return notice + readLines(state, bytes, flush && offset === current.size);
  } catch { return ''; }
  finally { await handle?.close().catch(() => {}); }
}

/** Snapshot log positions before launch, then read only the output of this run. */
export async function createCycleFeed(directory, { now = Date.now, attach = false, mask = text => text } = {}) {
  const folder = path.join(directory, 'logs');
  const loopFile = path.join(folder, 'loop.log');
  const initial = await fileInfo(loopFile);
  const loop = await snapshotCursor(loopFile, initial, attach ? Math.max(0, (initial?.size || 0) - 8192) : undefined);
  const previous = [];
  for (const file of await candidates(folder, now())) {
    const info = await fileInfo(file);
    if (info) previous.push({ file, info });
  }
  const active = attach ? previous.reduce((latest, row) => row.info.mtimeMs > (latest?.info.mtimeMs ?? 0) ? row : latest, null) : null;
  const files = new Map();
  for (const { file, info } of previous) {
    files.set(file, await snapshotCursor(file, info, active?.file === file ? Math.max(0, info.size - 8192) : undefined));
  }
  return {
    async read({ flush = false } = {}) {
      const state = await readUpdate(loopFile, loop, flush);
      const output = [];
      const candidatesNow = await candidates(folder, now());
      const current = new Set(candidatesNow);
      for (const old of files.keys()) if (!current.has(old)) files.delete(old);
      for (const file of candidatesNow) {
        const known = files.get(file) || cursor(null);
        files.set(file, known);
        const text = await readUpdate(file, known, flush);
        if (text) output.push(text);
      }
      return sanitize([state, ...output].filter(Boolean).join(''), mask);
    },
  };
}

/** Collect launcher diagnostics even if the cycle never creates a log. */
export function captureCycleProcessOutput(child, { mask = text => text, skipLoggedStdout = false } = {}) {
  let output = '';
  function watch(stream, skipLoop) {
    if (!stream) return;
    let pending = Buffer.alloc(0);
    let discarding = false;
    const append = text => {
      const filtered = skipLoop ? text.split(/(?<=\n)/).filter(line => !LOOP_LINE.test(line)).join('') : text;
      output = (output + sanitize(filtered, mask)).slice(-PROCESS_OUTPUT_LIMIT);
    };
    stream.on('data', chunk => {
      if (discarding) {
        const newline = chunk.indexOf(10);
        if (newline < 0) return;
        chunk = chunk.subarray(newline + 1);
        discarding = false;
      }
      pending = Buffer.concat([pending, chunk]);
      const end = pending.lastIndexOf(10) + 1;
      if (end) append(decode(pending.subarray(0, end)));
      pending = pending.subarray(end);
      if (pending.length > READ_LIMIT) {
        // Avoid exposing a split secret or retaining an unbounded unterminated line.
        pending = Buffer.alloc(0);
        discarding = true;
        append('[output line omitted]\n');
      }
    });
    stream.on('end', () => { if (pending.length) append(decode(pending)); pending = Buffer.alloc(0); });
    stream.on('error', () => { pending = Buffer.alloc(0); });
  }
  watch(child.stdout, skipLoggedStdout);
  watch(child.stderr, false);
  return () => {
    const text = output;
    output = '';
    return text;
  };
}

