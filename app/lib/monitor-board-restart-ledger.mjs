import fs from 'node:fs';
import path from 'node:path';

export function appendBoardRestartEntry(filePath, entry) {
  const line = JSON.stringify(entry);
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.appendFileSync(filePath, line + '\n', 'utf8');
}

// Launch scripts export who asked for this start; unknown callers stay visible as 'monitor'/'start'.
export function restartOriginFromEnv(env = process.env) {
  const clean = (v, fallback) => {
    const s = String(v ?? '').replace(/[^\p{L}\p{N}_ .:@/+-]/gu, '').trim().slice(0, 80);
    return s || fallback;
  };
  return { by: clean(env.VABES_RESTART_BY, 'monitor'), reason: clean(env.VABES_RESTART_REASON, 'start') };
}

export function readBoardRestartEntries(filePath, limit = 50) {
  try {
    const lines = fs.readFileSync(filePath, 'utf8').split(/\r?\n/).filter(Boolean);
    return lines.slice(-limit).map((l) => JSON.parse(l));
  } catch {
    return [];
  }
}