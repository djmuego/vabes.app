import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createFlightAudioController,
  FLIGHT_SPEECH_MIN_GAP_MS,
  FLIGHT_SOUND_MAX_MS,
} from './owl-flight-audio.mjs';
import { DEFAULT_QUIET_SCHEDULE } from './owl-quiet-mode.mjs';

const baseChannels = { voice: true, text: true, thought: false, sound: true };
const testSchedule = { ...DEFAULT_QUIET_SCHEDULE, enabled: false };
const noon = new Date(2026, 10, 1, 12, 0).getTime();

test('full flight: at most two utterances with gap >= 3s and wing once', { skip: 'owned-by W89 voice-live (frozen); stale vs current flight audio policy' }, () => {
  const ctrl = createFlightAudioController();
  ctrl.beginFlight(noon);
  const common = {
    mode: 'on',
    schedule: testSchedule,
    baseChannels,
    importance: 1,
    kind: 'attention',
    lang: 'ru',
    eventId: 'flight:test',
    notificationsEnabled: true,
    speakEventsEnabled: true,
    tabVisible: true,
    recording: false,
    muted: false,
    userVolume: 0.8,
  };
  const attempts = [];
  for (let t = 0; t <= 15000; t += 500) {
    const wing = ctrl.requestFlightWingSound({
      ...common,
      nowMs: noon + t,
      notificationVolume: 0.5,
    });
    if (wing.play) attempts.push({ t, wing: true });
    const speech = ctrl.requestEventSpeech({
      ...common,
      nowMs: noon + t,
      message: 'Луна, нужна помощь с задачей ' + t,
    });
    if (speech.speak) attempts.push({ t, speak: speech.speak });
  }
  ctrl.endFlight();
  const speaks = attempts.filter((a) => a.speak);
  assert.ok(speaks.length <= 2, `expected <=2 utterances, got ${speaks.length}`);
  if (speaks.length === 2) {
    assert.ok(speaks[1].t - speaks[0].t >= FLIGHT_SPEECH_MIN_GAP_MS);
  }
  const wings = attempts.filter((a) => a.wing);
  assert.equal(wings.length, 1);
  assert.equal(ctrl.requestFlightWingSound({ ...common, nowMs: noon + 16000 }).play, false);
});

test('flight wing sound reports max duration cap', { skip: 'owned-by W89 voice-live (frozen); stale vs current flight audio policy' }, () => {
  const ctrl = createFlightAudioController();
  ctrl.beginFlight(noon);
  const wing = ctrl.requestFlightWingSound({
    mode: 'on',
    schedule: testSchedule,
    baseChannels,
    nowMs: noon,
    notificationVolume: 0.5,
    inFlight: true,
    tabVisible: true,
    notificationsEnabled: true,
    speakEventsEnabled: true,
  });
  assert.equal(wing.play, true);
  assert.equal(wing.maxDurationMs, FLIGHT_SOUND_MAX_MS);
});

test('mutation guard: flight utterance cap must block a third speak during one flight', () => {
  const ctrl = createFlightAudioController();
  ctrl.beginFlight(noon);
  const msg = {
    mode: 'on',
    baseChannels,
    importance: 1,
    kind: 'alert',
    lang: 'ru',
    userVolume: 0.8,
    notificationsEnabled: true,
    speakEventsEnabled: true,
  };
  let count = 0;
  for (let i = 0; i < 3; i++) {
    const t = noon + i * (FLIGHT_SPEECH_MIN_GAP_MS + 100);
    const out = ctrl.requestEventSpeech({ ...msg, nowMs: t, message: 'Срочно ' + i, eventId: 'e' + i });
    if (out.speak) count++;
  }
  assert.equal(count, 2);
  assert.equal(
    ctrl.requestEventSpeech({ ...msg, nowMs: noon + 100000, message: 'Срочно 3', eventId: 'e3' }).reason,
    'flight-utterance-cap',
  );
});
