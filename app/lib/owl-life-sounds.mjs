/** Tamagotchi life-sound policy (OWL-4). Does not play audio or load assets. */

export const LIFE_SOUND_KINDS = Object.freeze(['idleMicro', 'tinyVocal', 'wingWhoosh']);

export const DEFAULT_LIFE_SOUND_POLICY = Object.freeze({
  enabled: true,
  minIdleGapMs: 45_000,
  maxIdleGapMs: 120_000,
  volumeMinScale: 0.15,
  volumeMaxScale: 0.25,
  maxLifeSoundsPer10Min: 6,
  tinyVocalWindowMs: 10 * 60 * 1000,
  wingVolumeScale: 0.12,
});

const TEN_MIN_MS = 10 * 60 * 1000;

/** Normalize persisted life-sound settings; unknown keys dropped. */
export function migrateLifeSoundPolicy(saved) {
  const base = DEFAULT_LIFE_SOUND_POLICY;
  const record = saved && typeof saved === 'object' && !Array.isArray(saved) ? saved : {};
  const bool = (key) => (typeof record[key] === 'boolean' ? record[key] : base[key]);
  const int = (key, min, max) => {
    const value = record[key];
    return Number.isInteger(value) && value >= min && value <= max ? value : base[key];
  };
  const scale = (key, fallback) => {
    const value = Number(record[key]);
    return Number.isFinite(value) && value > 0 && value <= 1 ? value : fallback;
  };
  return {
    enabled: bool('enabled'),
    minIdleGapMs: int('minIdleGapMs', 15_000, 300_000),
    maxIdleGapMs: int('maxIdleGapMs', 30_000, 600_000),
    volumeMinScale: scale('volumeMinScale', base.volumeMinScale),
    volumeMaxScale: scale('volumeMaxScale', base.volumeMaxScale),
    maxLifeSoundsPer10Min: int('maxLifeSoundsPer10Min', 1, 20),
    tinyVocalWindowMs: int('tinyVocalWindowMs', 60_000, 3_600_000),
    wingVolumeScale: scale('wingVolumeScale', base.wingVolumeScale),
  };
}

export function createLifeSoundLedger() {
  return {
    playedAt: [],
    tinyVocalAt: [],
    nextIdleEligibleAt: 0,
  };
}

function pruneWindow(timestamps, nowMs, windowMs) {
  const cutoff = nowMs - windowMs;
  return timestamps.filter((t) => t >= cutoff);
}

function countInWindow(timestamps, nowMs, windowMs) {
  return pruneWindow(timestamps, nowMs, windowMs).length;
}

/** Volume for idle/tiny vocal: 15–25% of notification volume, never above user notification level. */
export function lifeSoundVolume(notificationVolume, policy = DEFAULT_LIFE_SOUND_POLICY, rng = Math.random) {
  const p = migrateLifeSoundPolicy(policy);
  const base = Number(notificationVolume);
  const notify = Number.isFinite(base) ? Math.max(0, Math.min(1, base)) : 0.5;
  const lo = Math.min(p.volumeMinScale, p.volumeMaxScale);
  const hi = Math.max(p.volumeMinScale, p.volumeMaxScale);
  const t = typeof rng === 'function' ? Math.max(0, Math.min(1, rng())) : 0.2;
  const scale = lo + (hi - lo) * t;
  return Math.min(notify, notify * scale);
}

export function wingWhooshVolume(notificationVolume, policy = DEFAULT_LIFE_SOUND_POLICY) {
  const p = migrateLifeSoundPolicy(policy);
  const base = Number(notificationVolume);
  const notify = Number.isFinite(base) ? Math.max(0, Math.min(1, base)) : 0.5;
  return Math.min(notify, notify * p.wingVolumeScale);
}

function scheduleNextIdle(nowMs, policy, rng) {
  const p = migrateLifeSoundPolicy(policy);
  const min = Math.min(p.minIdleGapMs, p.maxIdleGapMs);
  const max = Math.max(p.minIdleGapMs, p.maxIdleGapMs);
  const span = max - min;
  const roll = typeof rng === 'function' ? Math.max(0, Math.min(1, rng())) : 0;
  return nowMs + min + Math.floor(span * roll);
}

function recordPlay(ledger, kind, nowMs, policy, rng) {
  const playedAt = [...pruneWindow(ledger.playedAt || [], nowMs, TEN_MIN_MS), nowMs];
  const tinyVocalAt =
    kind === 'tinyVocal'
      ? [...pruneWindow(ledger.tinyVocalAt || [], nowMs, migrateLifeSoundPolicy(policy).tinyVocalWindowMs), nowMs]
      : pruneWindow(ledger.tinyVocalAt || [], nowMs, migrateLifeSoundPolicy(policy).tinyVocalWindowMs);
  const nextIdleEligibleAt =
    kind === 'idleMicro' ? scheduleNextIdle(nowMs, policy, rng) : ledger.nextIdleEligibleAt || 0;
  return { playedAt, tinyVocalAt, nextIdleEligibleAt };
}

function sharedSuppress({
  policy,
  presenceLifeSounds = true,
  muted = false,
  tabVisible = true,
  recording = false,
  notificationActive = false,
  scheduledQuietBlocksAudio = false,
}) {
  const p = migrateLifeSoundPolicy(policy);
  if (!p.enabled) return 'disabled';
  if (!presenceLifeSounds) return 'presence';
  if (muted) return 'muted';
  if (!tabVisible) return 'hidden-tab';
  if (recording) return 'recording';
  if (notificationActive) return 'notification';
  if (scheduledQuietBlocksAudio) return 'quiet-hours';
  return null;
}

/**
 * Decide whether a tamagotchi life sound may play. Caller plays clips; this module enforces caps only.
 * Compose with W91 resolveOwlPresence (presenceLifeSounds) and notification playback state.
 */
export function decideLifeSound({
  kind = 'idleMicro',
  nowMs = Date.now(),
  policy: rawPolicy,
  ledger = createLifeSoundLedger(),
  notificationVolume = 0.5,
  presenceLifeSounds = true,
  muted = false,
  tabVisible = true,
  recording = false,
  notificationActive = false,
  scheduledQuietBlocksAudio = false,
  inFlight = false,
  rng = Math.random,
} = {}) {
  const policy = migrateLifeSoundPolicy(rawPolicy);
  if (!LIFE_SOUND_KINDS.includes(kind)) {
    return { play: false, volume: 0, reason: 'unknown-kind', ledger };
  }

  const blocked = sharedSuppress({
    policy,
    presenceLifeSounds,
    muted,
    tabVisible,
    recording,
    notificationActive,
    scheduledQuietBlocksAudio,
  });
  if (blocked) {
    return { play: false, volume: 0, reason: blocked, ledger };
  }

  if (kind === 'wingWhoosh') {
    if (!inFlight) {
      return { play: false, volume: 0, reason: 'not-in-flight', ledger };
    }
    if (countInWindow(ledger.playedAt || [], nowMs, TEN_MIN_MS) >= policy.maxLifeSoundsPer10Min) {
      return { play: false, volume: 0, reason: 'cap-10min', ledger };
    }
    const volume = wingWhooshVolume(notificationVolume, policy);
    const nextLedger = recordPlay(ledger, kind, nowMs, policy, rng);
    return { play: true, volume, reason: 'wing', ledger: nextLedger };
  }

  if (kind === 'tinyVocal') {
    if (countInWindow(ledger.tinyVocalAt || [], nowMs, policy.tinyVocalWindowMs) >= 1) {
      return { play: false, volume: 0, reason: 'tiny-vocal-cap', ledger };
    }
    if (countInWindow(ledger.playedAt || [], nowMs, TEN_MIN_MS) >= policy.maxLifeSoundsPer10Min) {
      return { play: false, volume: 0, reason: 'cap-10min', ledger };
    }
    const volume = lifeSoundVolume(notificationVolume, policy, rng);
    const nextLedger = recordPlay(ledger, kind, nowMs, policy, rng);
    return { play: true, volume, reason: 'tiny-vocal', ledger: nextLedger };
  }

  // idleMicro
  const eligibleAt = ledger.nextIdleEligibleAt || 0;
  if (nowMs < eligibleAt) {
    return { play: false, volume: 0, reason: 'idle-cooldown', ledger };
  }
  if (countInWindow(ledger.playedAt || [], nowMs, TEN_MIN_MS) >= policy.maxLifeSoundsPer10Min) {
    return { play: false, volume: 0, reason: 'cap-10min', ledger };
  }
  const volume = lifeSoundVolume(notificationVolume, policy, rng);
  const nextLedger = recordPlay(ledger, 'idleMicro', nowMs, policy, rng);
  return { play: true, volume, reason: 'idle-micro', ledger: nextLedger };
}
