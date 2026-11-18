import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { maskArchitectCliSecrets } from './architect-cli-errors.mjs';

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const DEFAULT_LOG = path.join(REPO_ROOT, '.tmp', 'architect-channel.log');
const ROTATE_BYTES = 2 * 1024 * 1024;

/** @type {string} */
let journalPath = DEFAULT_LOG;

export function setArchitectChannelJournalPathForTests(next) {
  journalPath = next || DEFAULT_LOG;
}

function ensureParent(filePath) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
}

function rotateIfNeeded(filePath) {
  try {
    const st = fs.statSync(filePath);
    if (st.size < ROTATE_BYTES) return;
    const backup = `${filePath}.1`;
    try { fs.unlinkSync(backup); } catch {}
    fs.renameSync(filePath, backup);
  } catch (err) {
    if (err && err.code !== 'ENOENT') throw err;
  }
}

/**
 * @param {{ time?: string, channel: string, ok: boolean, class?: string, exitCode?: number|null, ms?: number, detail?: string, projectKey?: string }} entry
 */
export function appendArchitectChannelJournal(entry = {}) {
  const filePath = journalPath;
  ensureParent(filePath);
  rotateIfNeeded(filePath);
  const row = {
    time: entry.time || new Date().toISOString(),
    channel: String(entry.channel || ''),
    ok: !!entry.ok,
    class: entry.class ? String(entry.class) : null,
    exitCode: entry.exitCode ?? null,
    ms: typeof entry.ms === 'number' ? entry.ms : null,
    detail: maskArchitectCliSecrets(String(entry.detail || '').slice(0, 600)),
    projectKey: entry.projectKey ? String(entry.projectKey) : null,
    answeredBy: entry.answeredBy ? String(entry.answeredBy) : null,
    model: entry.model ? String(entry.model) : null,
  };
  fs.appendFileSync(filePath, `${JSON.stringify(row)}\n`, 'utf8');
  return row;
}

/** @param {number} [limit] */
export function readArchitectChannelJournal(limit = 30) {
  const filePath = journalPath;
  try {
    const lines = fs.readFileSync(filePath, 'utf8').split(/\r?\n/).filter(Boolean);
    return lines.slice(-limit).map((line) => {
      const row = JSON.parse(line);
      return {
        time: row.time ?? null,
        channel: row.channel ?? '',
        ok: !!row.ok,
        class: row.class ?? null,
        ms: typeof row.ms === 'number' ? row.ms : null,
        detail: maskArchitectCliSecrets(String(row.detail || '').slice(0, 200)),
      };
    });
  } catch {
    return [];
  }
}