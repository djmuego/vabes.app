/** Speech and announcement policy (OWL-1 / no-startle). Does not play audio or call providers. */

export const DEFAULT_VOICE_POLICY = Object.freeze({
  allowSpeechRepeats: false,
  routineVisualOnly: true,
  autoSpeakMaxImportance: 1,
  voiceVolumeScale: 0.6,
  maxSpokenCharsRu: 45,
  maxSpokenCharsEn: 120,
  eventDedupeMs: 10 * 60 * 1000,
  maxSpokenUtterancesPer5Min: 3,
  minRepeatGapMs: 3000,
});

const PREFIX_PATTERNS = Object.freeze([
  /^луна\s*[,:\-—–]\s*/iu,
  /^luna\s*[,:\-—–]\s*/iu,
  /^луна\s+/iu,
  /^luna\s+/iu,
]);

/** Normalize persisted policy; unknown keys dropped. Repeats stay off unless explicitly enabled. */
export function migrateVoicePolicy(saved) {
  const base = DEFAULT_VOICE_POLICY;
  const record = saved && typeof saved === 'object' && !Array.isArray(saved) ? saved : {};
  const bool = (key) => (typeof record[key] === 'boolean' ? record[key] : base[key]);
  const int = (key, min, max) => {
    const value = record[key];
    return Number.isInteger(value) && value >= min && value <= max ? value : base[key];
  };
  const scale = () => {
    const value = Number(record.voiceVolumeScale);
    return Number.isFinite(value) && value > 0 && value <= 1 ? value : base.voiceVolumeScale;
  };
  return {
    allowSpeechRepeats: bool('allowSpeechRepeats'),
    routineVisualOnly: bool('routineVisualOnly'),
    autoSpeakMaxImportance: int('autoSpeakMaxImportance', 1, 3),
    voiceVolumeScale: scale(),
    maxSpokenCharsRu: int('maxSpokenCharsRu', 20, 120),
    maxSpokenCharsEn: int('maxSpokenCharsEn', 40, 240),
    eventDedupeMs: int('eventDedupeMs', 60_000, 3_600_000),
    maxSpokenUtterancesPer5Min: int('maxSpokenUtterancesPer5Min', 1, 10),
    minRepeatGapMs: int('minRepeatGapMs', 1000, 60_000),
  };
}

/** Remove repeated Luna/Luna-style call-sign prefixes from text destined for TTS. */
export function stripCallSignPrefixes(text) {
  let out = String(text || '').replace(/\s+/g, ' ').trim();
  if (!out) return '';
  let changed = true;
  while (changed) {
    changed = false;
    for (const re of PREFIX_PATTERNS) {
      const next = out.replace(re, '').trim();
      if (next !== out) {
        out = next;
        changed = true;
      }
    }
  }
  return out;
}

export function capSpokenText(text, lang = 'ru', policy = DEFAULT_VOICE_POLICY) {
  const p = migrateVoicePolicy(policy);
  const limit = String(lang).toLowerCase().startsWith('en') ? p.maxSpokenCharsEn : p.maxSpokenCharsRu;
  const cleaned = stripCallSignPrefixes(text);
  if (cleaned.length <= limit) return cleaned;
  const slice = cleaned.slice(0, limit);
  const lastSpace = slice.lastIndexOf(' ');
  return (lastSpace > limit * 0.6 ? slice.slice(0, lastSpace) : slice).trim();
}

/** Effective playback volume: scales down only, never above the user's preference. */
export function effectiveSpeechVolume(userVolume, policy = DEFAULT_VOICE_POLICY) {
  const base = Number(userVolume);
  const user = Number.isFinite(base) ? Math.max(0, Math.min(1, base)) : 0.8;
  const scale = migrateVoicePolicy(policy).voiceVolumeScale;
  return Math.min(user, user * scale);
}

export function createSpeechLedger() {
  return { byEvent: Object.create(null), spokenAt: [], lastText: null, lastTextAt: 0 };
}

function pruneSpokenAt(spokenAt, nowMs) {
  const cutoff = nowMs - 5 * 60 * 1000;
  return spokenAt.filter((t) => t >= cutoff);
}

function rateLimitReached(ledger, policy, nowMs) {
  const p = migrateVoicePolicy(policy);
  const recent = pruneSpokenAt(ledger.spokenAt || [], nowMs);
  return recent.length >= p.maxSpokenUtterancesPer5Min;
}

function eventRecentlySpoken(ledger, eventId, policy, nowMs) {
  if (!eventId) return false;
  const p = migrateVoicePolicy(policy);
  const prev = ledger.byEvent?.[eventId];
  if (!Number.isFinite(prev)) return false;
  if (nowMs - prev < p.eventDedupeMs) return true;
  if (!migrateVoicePolicy(policy).allowSpeechRepeats) return true;
  return nowMs - prev < p.minRepeatGapMs;
}

function recordSpeech(ledger, eventId, text, nowMs) {
  const next = {
    byEvent: { ...(ledger.byEvent || {}) },
    spokenAt: pruneSpokenAt(ledger.spokenAt || [], nowMs),
    lastText: text,
    lastTextAt: nowMs,
  };
  if (eventId) next.byEvent[eventId] = nowMs;
  next.spokenAt.push(nowMs);
  return next;
}

/**
 * Decide whether an owl event may speak. Visual notice is preserved whenever there is a message.
 * Compose with W91 resolveOwlPresence by passing presenceVoice / presenceSound from the caller.
 */
export function decideEventSpeech({
  eventId = null,
  importance = 2,
  kind = 'event',
  message = '',
  lang = 'ru',
  nowMs = Date.now(),
  policy: rawPolicy,
  ledger = createSpeechLedger(),
  recording = false,
  tabVisible = true,
  notificationsEnabled = true,
  speakEventsEnabled = true,
  presenceVoice = true,
  muted = false,
  userVolume = 0.8,
} = {}) {
  const policy = migrateVoicePolicy(rawPolicy);
  const msg = String(message || '').trim();
  const visual = msg.length > 0;
  const volume = effectiveSpeechVolume(userVolume, policy);

  const deny = (reason) => ({
    visual,
    speak: null,
    spokenText: null,
    volume,
    reason,
    ledger,
  });

  if (!msg) return deny('empty');
  if (recording) return deny('recording');
  if (!tabVisible) return deny('hidden-tab');
  if (!notificationsEnabled) return deny('notifications-off');
  if (!speakEventsEnabled) return deny('speak-events-off');
  if (muted || !presenceVoice) return deny('muted-or-presence');

  const solicited = kind === 'chatReply' || kind === 'userReply';
  if (!solicited) {
    if (policy.routineVisualOnly && importance > policy.autoSpeakMaxImportance) {
      return deny('visual-only-routine');
    }
    if (eventRecentlySpoken(ledger, eventId, policy, nowMs)) {
      return deny('event-dedupe');
    }
    if (rateLimitReached(ledger, policy, nowMs)) {
      return deny('rate-limit');
    }
    if (ledger.lastText === msg && nowMs - (ledger.lastTextAt || 0) < policy.eventDedupeMs) {
      return deny('text-dedupe');
    }
  }

  const spokenText = capSpokenText(msg, lang, policy);
  if (!spokenText) return deny('empty-after-strip');

  const nextLedger = solicited ? ledger : recordSpeech(ledger, eventId, msg, nowMs);
  return {
    visual,
    speak: spokenText,
    spokenText,
    volume,
    reason: solicited ? 'solicited' : 'allowed',
    ledger: nextLedger,
  };
}
