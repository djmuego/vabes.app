/** Composes W91 presence with OWL-1 speech and OWL-4 life-sound policies. No playback. */

import {
  migrateQuietSchedule,
  resolveOwlPresence,
  scheduledNightSuppressesAudio,
} from './owl-quiet-mode.mjs';
import { createSpeechLedger, decideEventSpeech } from './owl-voice-policy.mjs';
import { createLifeSoundLedger, decideLifeSound } from './owl-life-sounds.mjs';

export function createOwlAudioSession(extra = {}) {
  return {
    speechLedger: createSpeechLedger(),
    lifeLedger: createLifeSoundLedger(),
    ...extra,
  };
}

function toDate(now) {
  if (now instanceof Date) return now;
  if (Number.isFinite(now)) return new Date(now);
  return new Date();
}

function nowMs(now) {
  return toDate(now).getTime();
}

/** Resolve W91 effective channels for an event at `now`. */
export function composePresence({
  mode,
  schedule,
  now = Date.now(),
  eventImportance = 2,
  baseChannels,
} = {}) {
  const at = toDate(now);
  return resolveOwlPresence({
    mode,
    schedule,
    now: at,
    eventImportance,
    baseChannels,
  });
}

/** Speech path: W91 voice gate, then OWL-1 no-startle policy. Updates session speech ledger. */
function eventImportanceFrom(input, fallback = 2) {
  if (Number.isInteger(input.eventImportance)) return input.eventImportance;
  if (Number.isInteger(input.importance)) return input.importance;
  return fallback;
}

export function composeEventSpeech(input = {}) {
  const {
    mode,
    schedule,
    now = Date.now(),
    baseChannels,
    session = createOwlAudioSession(),
    eventImportance: _ignored,
    importance: _ignored2,
    ...speechInput
  } = input;
  const eventImportance = eventImportanceFrom(input);

  const presence = composePresence({ mode, schedule, now, eventImportance, baseChannels });
  const speech = decideEventSpeech({
    ...speechInput,
    importance: eventImportance,
    nowMs: nowMs(now),
    presenceVoice: presence.voice,
    ledger: session.speechLedger,
  });

  return {
    presence,
    visual: speech.visual,
    speak: speech.speak,
    spokenText: speech.spokenText,
    volume: speech.volume,
    reason: speech.reason,
    session: { ...session, speechLedger: speech.ledger },
  };
}

/** Life-sound path: W91 lifeSounds gate plus OWL-4 caps. Updates session life ledger. */
export function composeLifeSound(input = {}) {
  const {
    mode,
    schedule,
    now = Date.now(),
    baseChannels,
    session = createOwlAudioSession(),
    inFlight = false,
    eventImportance: _ignored,
    importance: _ignored2,
    ...lifeInput
  } = input;
  const eventImportance = eventImportanceFrom(input);

  const at = toDate(now);
  const presence = composePresence({ mode, schedule, now: at, eventImportance, baseChannels });
  const sched = migrateQuietSchedule(schedule);
  const nightBlocks = scheduledNightSuppressesAudio(sched, at, eventImportance);

  const life = decideLifeSound({
    ...lifeInput,
    nowMs: at.getTime(),
    presenceLifeSounds: presence.lifeSounds,
    scheduledQuietBlocksAudio: presence.lifeSounds && nightBlocks,
    inFlight,
    ledger: session.lifeLedger,
  });

  return {
    presence,
    play: life.play,
    volume: life.volume,
    reason: life.reason,
    session: { ...session, lifeLedger: life.ledger },
  };
}

/** Notification clip gate from W91 sound channel and runtime suppressors. */
export function composeNotificationSound(input = {}) {
  const {
    mode,
    schedule,
    now = Date.now(),
    baseChannels,
    muted = false,
    recording = false,
    tabVisible = true,
    automatedValidation = false,
  } = input;
  const eventImportance = eventImportanceFrom(input);
  const presence = composePresence({ mode, schedule, now, eventImportance, baseChannels });
  if (automatedValidation) {
    return { presence, play: false, reason: 'automated-validation' };
  }
  if (!presence.sound) return { presence, play: false, reason: 'presence' };
  if (muted) return { presence, play: false, reason: 'muted' };
  if (recording) return { presence, play: false, reason: 'recording' };
  if (!tabVisible) return { presence, play: false, reason: 'hidden-tab' };
  return { presence, play: true, reason: 'allowed' };
}
