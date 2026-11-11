import type { RawStatus } from '../adapter/types';
import { getCityPreferences, playCitySystemVoice, subscribeCityPreferences } from './cityPerformance';

const PHRASES = {
  'system.build.passed': 'Сборка готова.',
  'system.tests.passed': 'Проверки пройдены.',
  'system.owner.answer_needed': 'Нужен ваш ответ.',
} as const;
type EventKind = keyof typeof PHRASES;
type Announcement = { key: string; kind: EventKind; at: number; expires: number };
const DECISION = 'system.owner.answer_needed';
const LEDGER_KEY = 'vabes.hub.system-voice.played.v1';
const RETRY_MS = 500;
const TTL = 45_000;
const SHA = /^[a-f0-9]{64}$/;
const opaque = (value: unknown): value is string =>
  typeof value === 'string' && value.length > 0 && value.length <= 160 && value.trim() === value;
const record = (value: unknown): Record<string, unknown> | null =>
  value !== null && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : null;

function makeEvent(kind: EventKind, identity: string[], at: number, observedAt: number, now: number): Announcement | null {
  if (!Number.isSafeInteger(at) || at <= 0 || at > observedAt || observedAt - at >= TTL) return null;
  return { key: JSON.stringify([kind, ...identity]), kind, at, expires: now + TTL - (observedAt - at) };
}

function decisions(rows: unknown[], observedAt: number, now: number, projectKey?: string) {
  return rows.flatMap(value => {
    const row = record(value);
    if (!row || !opaque(row.key) || !opaque(row.id) || (projectKey && row.key !== projectKey) ||
        row.answered !== null || row.escalated !== null || typeof row.since !== 'string') return [];
    const at = Date.parse(row.since);
    const event = makeEvent(DECISION, [row.key, row.id, String(at)], at, observedAt, now);
    return event ? [event] : [];
  });
}

function receipts(rows: unknown[], observedAt: number, now: number, projectKey?: string) {
  return rows.flatMap(value => {
    const row = record(value);
    if (!row || !opaque(row.id) || !opaque(row.projectKey) || (projectKey && row.projectKey !== projectKey) ||
        typeof row.revision !== 'string' || !SHA.test(row.revision) || typeof row.completedAt !== 'number') return [];
    const evidence = record(row.evidence);
    const kind = row.kind;
    if (kind === 'system.build.passed') {
      if (typeof evidence?.artifactSha256 !== 'string' || !SHA.test(evidence.artifactSha256)) return [];
    } else if (kind === 'system.tests.passed') {
      if (evidence?.suite !== 'hub-required') return [];
    } else return [];
    const event = makeEvent(kind, [row.projectKey, row.id, row.revision], row.completedAt, observedAt, now);
    return event ? [event] : [];
  });
}

let hasDecisions = false;
let hasReceipts = false;
let pending: Announcement[] = [];
let timer: number | undefined;
let attempting = false;
const seen = new Map<string, number>();

function clearPending() {
  pending = [];
  window.clearTimeout(timer);
  timer = undefined;
}

function reset() {
  hasDecisions = false;
  hasReceipts = false;
  clearPending();
}

function canSpeak() {
  const prefs = getCityPreferences();
  return !document.hidden && prefs.speech && prefs.humanVolume > 0;
}

function playedKeys(): string[] {
  try {
    const value: unknown = JSON.parse(window.localStorage.getItem(LEDGER_KEY) ?? '[]');
    return Array.isArray(value) ? value.filter((key): key is string => typeof key === 'string').slice(-128) : [];
  } catch {
    return [];
  }
}

function play(event: Announcement) {
  if (!canSpeak() || event.expires <= Date.now() || !pending.includes(event)) return;
  const played = playedKeys();
  if (!played.includes(event.key)) {
    if (playCitySystemVoice(PHRASES[event.kind]) !== 'spoken') return;
    try { window.localStorage.setItem(LEDGER_KEY, JSON.stringify([...played.slice(-127), event.key])); }
    catch { /* The in-tab queue still consumes this event. */ }
  }
  pending = pending.filter(item => item !== event);
}

function schedule() {
  if (timer !== undefined || !pending.length || !canSpeak()) return;
  timer = window.setTimeout(() => {
    timer = undefined;
    drain();
  }, RETRY_MS);
}

function drain() {
  if (attempting || !canSpeak()) return;
  pending = pending.filter(event => event.expires > Date.now());
  const event = pending[0];
  if (!event) return;
  const locks = window.navigator?.locks;
  if (!locks) {
    play(event);
    schedule();
    return;
  }
  // Serialize claim and playback across visible Hub tabs in this browser profile.
  attempting = true;
  void locks.request(LEDGER_KEY, { ifAvailable: true }, lock => {
    if (lock) play(event);
  }).catch(() => play(event)).finally(() => {
    attempting = false;
    schedule();
  });
}

export function observeCitySystemVoice(status: RawStatus | null, projectKey?: string) {
  if (!status || document.hidden) {
    reset();
    return;
  }
  const now = Date.now();
  const observedAt = typeof status.now === 'number' && Number.isSafeInteger(status.now) ? status.now : now;
  const liveDecisions = Array.isArray(status.decisions);
  const liveReceipts = Array.isArray(status.systemEvents);
  const questionEvents = liveDecisions ? decisions(status.decisions as unknown[], observedAt, now, projectKey) : [];
  const verificationEvents = liveReceipts ? receipts(status.systemEvents as unknown[], observedAt, now, projectKey) : [];
  const current = new Set([...questionEvents, ...verificationEvents].map(event => event.key));
  pending = pending.filter(event => current.has(event.key) && event.expires > now);

  for (const [key, expiry] of seen) if (expiry <= now) seen.delete(key);
  const add = (events: Announcement[], initialized: boolean) => {
    for (const event of events) {
      if (seen.has(event.key)) continue;
      seen.set(event.key, event.expires);
      if (initialized && canSpeak()) pending.push(event);
    }
  };
  add(questionEvents, hasDecisions);
  add(verificationEvents, hasReceipts);
  hasDecisions = liveDecisions;
  hasReceipts = liveReceipts;

  pending.sort((a, b) => Number(b.kind === DECISION) - Number(a.kind === DECISION) || a.at - b.at);
  pending.length = Math.min(8, pending.length);
  drain();
}

if (typeof window !== 'undefined') {
  window.addEventListener('pagehide', reset);
  document.addEventListener('visibilitychange', () => { if (document.hidden) reset(); });
  subscribeCityPreferences(() => { if (!canSpeak()) clearPending(); });
}

