#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const FINISH_RE = /loop finished|exiting/;
const STOP_EXIT_RE = /STOP file found - exiting\./;

/**
 * @param {string} folder
 * @param {object} [deps]
 */
export function readLoopLogTail(folder, deps = {}) {
  const readText = deps.readText ?? ((p) => {
    try {
      return fs.readFileSync(p, 'utf8');
    } catch {
      return '';
    }
  });
  const logPath = path.join(folder, 'logs', 'loop.log');
  const text = readText(logPath);
  if (!text) return { lines: [], mtimeMs: 0 };
  const lines = text.split(/\r?\n/).filter(Boolean);
  const tail = lines.slice(-8);
  let mtimeMs = 0;
  try {
    mtimeMs = (deps.stat ?? fs.statSync)(logPath).mtimeMs;
  } catch {
    /* skip */
  }
  return { lines: tail, mtimeMs, last: tail.length ? tail[tail.length - 1] : '' };
}

export function defaultIsAlive(pid) {
  if (!Number.isFinite(pid) || pid <= 0) return false;
  try {
    process.kill(pid, 0);
    return true;
  } catch (e) {
    if (e && typeof e === 'object' && 'code' in e && e.code === 'EPERM') return true;
    return false;
  }
}

export function parseLogLineTime(line) {
  const m = /^(\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2})/.exec(line ?? '');
  if (!m) return null;
  const t = Date.parse(m[1]);
  return Number.isFinite(t) ? t : null;
}

export function laneRunning(folder, deps = {}) {
  const exists = deps.exists ?? ((p) => {
    try {
      fs.accessSync(p);
      return true;
    } catch {
      return false;
    }
  });
  const readText = deps.readText ?? ((p) => {
    try {
      return fs.readFileSync(p, 'utf8');
    } catch {
      return '';
    }
  });
  const isAlive = deps.isAlive ?? defaultIsAlive;
  const pidPath = path.join(folder, 'loop.pid');
  if (!exists(pidPath)) return false;
  const pid = Number((readText(pidPath) || '').trim()) || 0;
  const { last } = readLoopLogTail(folder, deps);
  if (!pid) return false;
  return isAlive(pid) && !FINISH_RE.test(last);
}

function loadReviveLog(folder, deps) {
  const p = path.join(folder, 'revive.json');
  const exists = deps.exists ?? ((f) => {
    try {
      fs.accessSync(f);
      return true;
    } catch {
      return false;
    }
  });
  if (!exists(p)) return [];
  try {
    const raw = (deps.readText ?? fs.readFileSync.bind(fs))(p, 'utf8');
    const arr = JSON.parse(raw);
    return Array.isArray(arr) ? arr : null;
  } catch {
    return null;
  }
}

function reviveCount24h(entries, now) {
  const cut = now - 24 * 60 * 60 * 1000;
  return entries.filter((e) => (e.t ?? 0) >= cut).length;
}

function lastReviveAgeMs(entries, now) {
  let newest = 0;
  for (const e of entries) {
    if ((e.t ?? 0) > newest) newest = e.t;
  }
  return newest ? now - newest : Infinity;
}

/**
 * @param {object} opts
 * @param {string} opts.self
 * @param {string[]} opts.siblings
 * @param {number} [opts.maxPerDay]
 * @param {number} [opts.minGapMinutes]
 * @param {object} [deps]
 */
export function reviveSiblings(opts, deps = {}) {
  const now = deps.now ?? (() => Date.now());
  const nowMs = now();
  const exists = deps.exists ?? ((p) => {
    try {
      fs.accessSync(p);
      return true;
    } catch {
      return false;
    }
  });
  const readText = deps.readText ?? ((p) => {
    try {
      return fs.readFileSync(p, 'utf8');
    } catch {
      return '';
    }
  });
  const writeFile = deps.writeFile ?? ((p, d) => fs.writeFileSync(p, d, 'utf8'));
  const appendFile = deps.appendFile ?? ((p, d) => fs.appendFileSync(p, d, 'utf8'));
  const maxPerDay = opts.maxPerDay ?? 8;
  const minGapMs = (opts.minGapMinutes ?? 20) * 60 * 1000;
  const out = [];

  for (const folder of opts.siblings ?? []) {
    if (!folder) continue;
    try {
      if (!exists(folder)) continue;
      if (laneRunning(folder, deps)) continue;

      const stopPath = path.join(folder, 'STOP');
      const restartPath = path.join(folder, 'RESTART');
      if (exists(stopPath) || exists(restartPath)) continue;

      const logPath = path.join(folder, 'logs', 'loop.log');
      const allLines = ((deps.readText ?? fs.readFileSync.bind(fs))(logPath, 'utf8') || '')
        .split(/\r?\n/)
        .filter(Boolean);
      const last3 = allLines.slice(-3);
      const last = allLines.length ? allLines[allLines.length - 1] : '';
      if (last3.some((l) => STOP_EXIT_RE.test(l))) continue;

      let lastAt = parseLogLineTime(last);
      if (lastAt == null) {
        try {
          lastAt = (deps.stat ?? fs.statSync)(logPath).mtimeMs;
        } catch {
          lastAt = 0;
        }
      }
      const lastAge = nowMs - lastAt;
      if (last && lastAge < 3 * 60 * 1000) continue;

      const revivePath = path.join(folder, 'revive.json');
      const entries = loadReviveLog(folder, deps);
      if (entries === null) continue;
      if (reviveCount24h(entries, nowMs) >= maxPerDay) continue;
      if (lastReviveAgeMs(entries, nowMs) < minGapMs) continue;

      const iso = new Date(nowMs).toISOString().replace(/\.\d{3}Z$/, 'Z');
      const firstLine = `revive by ${opts.self} ${iso}`.slice(0, 60);
      writeFile(restartPath, `${firstLine}\n`);
      const clipped = (last || '').slice(0, 160);
      const next = [...entries, { t: nowMs, by: opts.self, last: clipped }].slice(-50);
      writeFile(revivePath, `${JSON.stringify(next, null, 2)}\n`);
      const name = path.basename(folder);
      out.push(`revived ${name}: ${clipped}`);
    } catch {
      /* skip sibling */
    }
  }
  return out;
}

function parseArgv(argv) {
  const out = { siblings: [] };
  for (let i = 2; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--self') out.self = argv[++i];
    else if (a === '--sibling') out.siblings.push(argv[++i]);
    else if (a === '--max-per-day') out.maxPerDay = Number(argv[++i]);
    else if (a === '--min-gap-minutes') out.minGapMinutes = Number(argv[++i]);
  }
  return out;
}

function main() {
  const opts = parseArgv(process.argv);
  if (!opts.self || !opts.siblings.length) process.exit(0);
  const lines = reviveSiblings(opts);
  for (const line of lines) process.stdout.write(`${line}\n`);
  process.exit(0);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main();
}