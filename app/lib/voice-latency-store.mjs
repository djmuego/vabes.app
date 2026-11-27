import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const DEFAULT_LOG = path.join(REPO_ROOT, '.tmp', 'voice-latency-turns.jsonl');
const RING_MAX = 50;
const ENGINE_SET = new Set(['cursor', 'codex', 'claude', 'local', 'auto']);
const OUTCOME_SET = new Set(['ok', 'fail', 'abort', 'cancel']);
const DURATION_KEYS = [
  'dRecognitionMs',
  'dRequestMs',
  'dCliStartMs',
  'dFirstOutputMs',
  'dAnswerMs',
  'dTtsRequestMs',
  'dAudioReadyMs',
  'dPlayingMs',
];
const TURN_ID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const MAX_MS = 600_000;
const MEDIAN_MIN_SAMPLES = 5;

/** @type {string} */
let logPath = DEFAULT_LOG;

export function setVoiceLatencyLogPathForTests(next) {
  logPath = next || DEFAULT_LOG;
}

function ensureParent(filePath) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
}

function readLines(filePath) {
  try {
    return fs.readFileSync(filePath, 'utf8').split(/\r?\n/).filter(Boolean);
  } catch (err) {
    if (err && err.code === 'ENOENT') return [];
    throw err;
  }
}

function writeRing(lines) {
  const filePath = logPath;
  ensureParent(filePath);
  const tail = lines.slice(-RING_MAX);
  fs.writeFileSync(filePath, tail.length ? `${tail.join('\n')}\n` : '', 'utf8');
}

export function validateVoiceLatencyPayload(body) {
  if (!body || Array.isArray(body) || typeof body !== 'object') return { ok: false, error: 'invalid-body' };
  const keys = Object.keys(body);
  const allowed = new Set(['turnId', 'engine', 'outcome', 'ttsChunks', ...DURATION_KEYS]);
  for (const key of keys) {
    if (!allowed.has(key)) return { ok: false, error: 'unknown-field', field: key };
  }
  const turnId = String(body.turnId || '');
  if (!TURN_ID_RE.test(turnId)) return { ok: false, error: 'invalid-turn-id' };
  const engine = String(body.engine || '').toLowerCase();
  if (!ENGINE_SET.has(engine)) return { ok: false, error: 'invalid-engine' };
  const outcome = String(body.outcome || '').toLowerCase();
  if (!OUTCOME_SET.has(outcome)) return { ok: false, error: 'invalid-outcome' };
  if (body.ttsChunks != null) {
    const n = Number(body.ttsChunks);
    if (!Number.isInteger(n) || n < 0 || n > 40) return { ok: false, error: 'invalid-tts-chunks' };
  }
  const row = { time: new Date().toISOString(), turnId, engine, outcome };
  if (body.ttsChunks != null) row.ttsChunks = Number(body.ttsChunks);
  for (const key of DURATION_KEYS) {
    if (body[key] == null) continue;
    const n = Number(body[key]);
    if (!Number.isInteger(n) || n < 0 || n > MAX_MS) return { ok: false, error: 'invalid-duration', field: key };
    row[key] = n;
  }
  return { ok: true, row };
}

export function appendVoiceLatencyTurn(row) {
  const lines = readLines(logPath);
  lines.push(JSON.stringify(row));
  writeRing(lines);
  return row;
}

function median(nums) {
  if (!nums.length) return null;
  const sorted = [...nums].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : Math.round((sorted[mid - 1] + sorted[mid]) / 2);
}

export function buildVoiceLatencyReport(limit = RING_MAX) {
  const lines = readLines(logPath).slice(-limit);
  const turns = [];
  for (const line of lines) {
    try {
      const row = JSON.parse(line);
      if (row && typeof row === 'object' && row.engine) turns.push(row);
    } catch { /* skip corrupt line */ }
  }
  const byEngine = {};
  for (const row of turns) {
    const engine = String(row.engine);
    byEngine[engine] ||= { samples: 0, dPlayingMs: [], dAnswerMs: [] };
    byEngine[engine].samples += 1;
    if (typeof row.dPlayingMs === 'number') byEngine[engine].dPlayingMs.push(row.dPlayingMs);
    if (typeof row.dAnswerMs === 'number') byEngine[engine].dAnswerMs.push(row.dAnswerMs);
  }
  const engines = {};
  for (const [engine, bucket] of Object.entries(byEngine)) {
    engines[engine] = {
      samples: bucket.samples,
      medianDPlayingMs: bucket.dPlayingMs.length >= MEDIAN_MIN_SAMPLES ? median(bucket.dPlayingMs) : null,
      medianDAnswerMs: bucket.dAnswerMs.length >= MEDIAN_MIN_SAMPLES ? median(bucket.dAnswerMs) : null,
    };
  }
  return {
    titleRu: 'Задержка голоса',
    totalSamples: turns.length,
    ringCapacity: RING_MAX,
    engines,
  };
}