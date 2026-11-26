#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { reviveSiblings } from './loop-revive.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

/**
 * @param {object} opts
 * @param {number} opts.minutes
 * @param {string} [opts.stopFile]
 * @param {string[]} [opts.watchFiles]
 * @param {string} [opts.boardFile]
 * @param {RegExp} [opts.boardPattern]
 * @param {number} [opts.stepSeconds]
 * @param {object} [deps]
 */
export async function waitLoop(opts, deps = {}) {
  const minutes = opts.minutes;
  if (minutes == null || Number.isNaN(Number(minutes)) || minutes < 0) {
    return { code: 2, line: null };
  }
  let pattern = opts.boardPattern;
  if (pattern && !(pattern instanceof RegExp)) {
    try {
      pattern = new RegExp(pattern);
    } catch {
      return { code: 2, line: null };
    }
  }

  const now = deps.now ?? (() => Date.now());
  const sleep = deps.sleep ?? ((ms) => new Promise((r) => setTimeout(r, ms)));
  const stepMs = (opts.stepSeconds ?? 20) * 1000;
  const deadline = now() + minutes * 60 * 1000;

  const statFile = deps.stat ?? ((p) => {
    try {
      return fs.statSync(p);
    } catch {
      return null;
    }
  });
  const exists = deps.exists ?? ((p) => {
    try {
      fs.accessSync(p);
      return true;
    } catch {
      return false;
    }
  });
  const readSlice = deps.readSlice ?? ((p, start, end) => {
    try {
      const fd = fs.openSync(p, 'r');
      const len = (end ?? fs.statSync(p).size) - start;
      if (len <= 0) {
        fs.closeSync(fd);
        return Buffer.alloc(0);
      }
      const buf = Buffer.alloc(len);
      fs.readSync(fd, buf, 0, len, start);
      fs.closeSync(fd);
      return buf;
    } catch {
      return null;
    }
  });

  const watchSnapshots = new Map();
  for (const f of opts.watchFiles ?? []) {
    if (!f) continue;
    const st = exists(f) ? statFile(f) : null;
    watchSnapshots.set(f, {
      exists: !!st,
      size: st?.size ?? 0,
      mtimeMs: st?.mtimeMs ?? 0,
    });
  }

  let boardSize = 0;
  let boardLineBuf = '';
  const boardFile = opts.boardFile;
  if (boardFile && exists(boardFile)) {
    const st = statFile(boardFile);
    boardSize = st?.size ?? 0;
  }

  const reviveEveryMs =
    opts.reviveEveryMinutes > 0 ? opts.reviveEveryMinutes * 60 * 1000 : 0;
  let nextReviveAt = reviveEveryMs ? now() + reviveEveryMs : 0;
  const reviveOpts =
    reviveEveryMs && opts.reviveSelf && (opts.reviveSiblings?.length ?? 0) > 0
      ? {
          self: opts.reviveSelf,
          siblings: opts.reviveSiblings,
          maxPerDay: opts.reviveMaxPerDay,
          minGapMinutes: opts.reviveMinGapMinutes,
        }
      : null;

  while (now() < deadline) {
    if (opts.stopFile && exists(opts.stopFile)) {
      return { code: 12, line: null };
    }

    for (const [f, snap] of watchSnapshots) {
      const st = exists(f) ? statFile(f) : null;
      const cur = {
        exists: !!st,
        size: st?.size ?? 0,
        mtimeMs: st?.mtimeMs ?? 0,
      };
      if (
        cur.exists !== snap.exists ||
        (cur.exists && (cur.size !== snap.size || cur.mtimeMs !== snap.mtimeMs))
      ) {
        const name = path.basename(f);
        return { code: 10, line: `woke: ${name}` };
      }
    }

    if (boardFile && exists(boardFile)) {
      const st = statFile(boardFile);
      const size = st?.size ?? 0;
      if (size < boardSize) {
        boardSize = size;
        boardLineBuf = '';
      } else if (size > boardSize && pattern) {
        const chunk = readSlice(boardFile, boardSize, size);
        if (chunk) {
          const text = chunk.toString('utf8');
          boardSize = size;
          const combined = boardLineBuf + text;
          const parts = combined.split('\n');
          boardLineBuf = combined.endsWith('\n') ? '' : (parts.pop() ?? '');
          for (const line of parts) {
            if (line && pattern.test(line)) {
              const preview = line.slice(0, 120);
              return { code: 11, line: `woke: board ${preview}` };
            }
          }
        }
      }
    }

    if (reviveOpts && now() >= nextReviveAt) {
      try {
        reviveSiblings(reviveOpts, deps);
      } catch {
        /* wait continues */
      }
      nextReviveAt = now() + reviveEveryMs;
    }

    const remaining = deadline - now();
    if (remaining <= 0) break;
    await sleep(Math.min(stepMs, remaining));
  }

  return { code: 0, line: null };
}

function parseArgs(argv) {
  const out = { watchFiles: [] };
  for (let i = 2; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--minutes') out.minutes = Number(argv[++i]);
    else if (a === '--stop') out.stopFile = argv[++i];
    else if (a === '--watch') out.watchFiles.push(argv[++i]);
    else if (a === '--board') out.boardFile = argv[++i];
    else if (a === '--board-pattern') out.boardPattern = argv[++i];
    else if (a === '--step') out.stepSeconds = Number(argv[++i]);
    else if (a === '--revive-every') out.reviveEveryMinutes = Number(argv[++i]);
    else if (a === '--self') out.reviveSelf = argv[++i];
    else if (a === '--sibling') {
      out.reviveSiblings ??= [];
      out.reviveSiblings.push(argv[++i]);
    }
    else if (a === '--max-per-day') out.reviveMaxPerDay = Number(argv[++i]);
    else if (a === '--min-gap-minutes') out.reviveMinGapMinutes = Number(argv[++i]);
  }
  return out;
}

async function main() {
  const opts = parseArgs(process.argv);
  if (opts.boardPattern) {
    try {
      opts.boardPattern = new RegExp(opts.boardPattern);
    } catch {
      process.exit(2);
    }
  }
  const result = await waitLoop(opts);
  if (result.line) process.stdout.write(`${result.line}\n`);
  process.exit(result.code);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main();
}