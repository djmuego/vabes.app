import fs from 'node:fs';
import path from 'node:path';

/**
 * Append-only escalation ledger (one logical record per decision id).
 * @typedef {{ id: string, firstAt: number, count: number, lastAt: number }} EscalationRecord
 */

const TWELVE_HOURS_MS = 12 * 60 * 60 * 1000;

/**
 * @param {{ file?: string|null, fs?: Pick<typeof fs, 'existsSync'|'readFileSync'|'appendFileSync'|'mkdirSync'|'unlinkSync'>, now?: () => number }} [deps]
 */
export function createEscalationLedger(deps = {}) {
  const fsMod = deps.fs ?? fs;
  const file = deps.file ?? null;
  /** @type {Map<string, EscalationRecord>} */
  const records = new Map();

  function load() {
    records.clear();
    if (!file || !fsMod.existsSync(file)) return;
    const text = fsMod.readFileSync(file, 'utf8');
    const lines = text.split(/\r?\n/).filter((l) => l.trim());
    for (const line of lines) {
      try {
        const row = JSON.parse(line);
        if (row && row.id) records.set(String(row.id), normalizeRecord(row));
      } catch {
        /* skip damaged lines */
      }
    }
  }

  function shouldEscalate(id, now) {
    const key = String(id || '');
    if (!key) return false;
    const r = records.get(key);
    if (!r) return true;
    return now - r.lastAt >= TWELVE_HOURS_MS;
  }

  function recordEscalation(id, now) {
    const key = String(id || '');
    if (!key) return null;
    const prev = records.get(key);
    const next = {
      id: key,
      firstAt: prev ? prev.firstAt : now,
      count: prev ? prev.count + 1 : 1,
      lastAt: now,
    };
    records.set(key, next);
    if (file) {
      fsMod.mkdirSync(path.dirname(file), { recursive: true });
      fsMod.appendFileSync(file, `${JSON.stringify(next)}\n`, 'utf8');
    }
    return next;
  }

  load();

  return {
    load,
    shouldEscalate,
    recordEscalation,
    get: (id) => records.get(String(id)) || null,
  };
}

function normalizeRecord(row) {
  return {
    id: String(row.id),
    firstAt: Number(row.firstAt) || 0,
    count: Math.max(1, Number(row.count) || 1),
    lastAt: Number(row.lastAt) || Number(row.firstAt) || 0,
  };
}