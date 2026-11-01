/** Flight-scoped speech and wing sound (N2-1 / OWL-1 + W91). Does not play audio. */

import { createOwlAudioSession, composeEventSpeech, composeLifeSound } from './owl-audio-presence.mjs';

export const FLIGHT_SOUND_MAX_MS = 1200;
export const FLIGHT_SPEECH_MAX_UTTERANCES = 2;
export const FLIGHT_SPEECH_MIN_GAP_MS = 3000;

export function createFlightAudioController(initial = {}) {
  let session = initial.session || createOwlAudioSession();
  let active = false;
  let utteranceTimes = [];
  let wingPlayedThisFlight = false;

  return {
    get session() {
      return session;
    },
    beginFlight(nowMs = Date.now()) {
      active = true;
      utteranceTimes = [];
      wingPlayedThisFlight = false;
      return nowMs;
    },
    endFlight() {
      active = false;
    },
    isActive() {
      return active;
    },
    requestEventSpeech(input = {}) {
      const nowMs = Number.isFinite(input.nowMs) ? input.nowMs : Date.now();
      const base = { ...input, session, now: input.now ?? nowMs, nowMs };
      if (!active) {
        const out = composeEventSpeech(base);
        session = out.session;
        return { ...out, flightGated: false };
      }
      if (utteranceTimes.length >= FLIGHT_SPEECH_MAX_UTTERANCES) {
        const out = composeEventSpeech(base);
        session = out.session;
        return { ...out, speak: null, spokenText: null, reason: 'flight-utterance-cap', flightGated: true };
      }
      if (utteranceTimes.length && nowMs - utteranceTimes[utteranceTimes.length - 1] < FLIGHT_SPEECH_MIN_GAP_MS) {
        const out = composeEventSpeech(base);
        session = out.session;
        return { ...out, speak: null, spokenText: null, reason: 'flight-gap', flightGated: true };
      }
      const out = composeEventSpeech(base);
      session = out.session;
      if (out.speak) utteranceTimes.push(nowMs);
      return { ...out, flightGated: false };
    },
    requestFlightWingSound(input = {}) {
      if (!active) {
        return { play: false, volume: 0, reason: 'not-in-flight', maxDurationMs: FLIGHT_SOUND_MAX_MS, session };
      }
      if (wingPlayedThisFlight) {
        return { play: false, volume: 0, reason: 'flight-wing-once', maxDurationMs: FLIGHT_SOUND_MAX_MS, session };
      }
      const out = composeLifeSound({ ...input, session, kind: 'wingWhoosh', inFlight: true });
      session = out.session;
      if (out.play) wingPlayedThisFlight = true;
      return { ...out, maxDurationMs: FLIGHT_SOUND_MAX_MS };
    },
    snapshot() {
      return {
        active,
        utteranceCount: utteranceTimes.length,
        utteranceTimes: [...utteranceTimes],
        wingPlayedThisFlight,
      };
    },
  };
}
