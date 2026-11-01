import test from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_QUIET_SCHEDULE } from './owl-quiet-mode.mjs';
import {
  composeEventSpeech,
  composeLifeSound,
  composeNotificationSound,
  composePresence,
  createOwlAudioSession,
} from './owl-audio-presence.mjs';

const base = { voice: true, text: true, thought: false, sound: true };
const noon = new Date(2026, 10, 1, 12, 0);
const night = new Date(2026, 10, 1, 23, 30);

test('compose presence: quiet keeps text, off keeps dashboard text only', () => {
  const quiet = composePresence({ mode: 'quiet', now: noon, baseChannels: base });
  assert.equal(quiet.voice, false);
  assert.equal(quiet.text, true);
  assert.equal(quiet.lifeSounds, false);

  const off = composePresence({ mode: 'off', now: noon, baseChannels: base });
  assert.equal(off.text, false);
  assert.equal(off.dashboardText, true);
  assert.equal(off.owlBalloon, false);
});

test('compose speech: routine stays visual under on mode', () => {
  const session = createOwlAudioSession();
  const out = composeEventSpeech({
    mode: 'on',
    now: noon,
    baseChannels: base,
    session,
    importance: 2,
    message: 'Луна, задача выполнена',
    lang: 'ru',
  });
  assert.equal(out.speak, null);
  assert.equal(out.visual, true);
  assert.equal(out.reason, 'visual-only-routine');
  assert.equal(out.presence.voice, true);
});

test('compose speech: quiet mode blocks voice but keeps visual', () => {
  const out = composeEventSpeech({
    mode: 'quiet',
    now: noon,
    baseChannels: base,
    importance: 1,
    kind: 'chatReply',
    message: 'Ответ совы',
  });
  assert.equal(out.speak, null);
  assert.equal(out.visual, true);
  assert.equal(out.reason, 'muted-or-presence');
});

test('compose speech: critical night may speak when wakeOnlyCritical enabled', () => {
  const schedule = { ...DEFAULT_QUIET_SCHEDULE, wakeOnlyCritical: true };
  const out = composeEventSpeech({
    mode: 'on',
    schedule,
    now: night,
    baseChannels: base,
    importance: 1,
    kind: 'chatReply',
    message: 'Критично',
    userVolume: 1,
  });
  assert.equal(out.speak, 'Критично');
  assert.ok(out.volume <= 1);
  assert.ok(out.volume <= 0.6);
});

test('compose speech: strips Luna prefix and respects dedupe', () => {
  const t0 = noon.getTime();
  let session = createOwlAudioSession();
  const first = composeEventSpeech({
    mode: 'on',
    now: t0,
    baseChannels: base,
    session,
    eventId: 'e1',
    importance: 1,
    message: 'Луна, готово',
  });
  assert.equal(first.speak, 'готово');
  session = first.session;

  const repeat = composeEventSpeech({
    mode: 'on',
    now: t0 + 500,
    baseChannels: base,
    session,
    eventId: 'e1',
    importance: 1,
    message: 'Луна, готово',
  });
  assert.equal(repeat.speak, null);
  assert.equal(repeat.reason, 'event-dedupe');
});

test('compose life sound: suppressed in quiet mode and during automated validation path', () => {
  const quiet = composeLifeSound({
    mode: 'quiet',
    now: noon,
    baseChannels: base,
    kind: 'idleMicro',
    notificationVolume: 0.8,
    rng: () => 0.5,
  });
  assert.equal(quiet.play, false);
  assert.equal(quiet.reason, 'presence');

  const night = composeLifeSound({
    mode: 'on',
    schedule: DEFAULT_QUIET_SCHEDULE,
    now: new Date(2026, 10, 1, 23, 0),
    baseChannels: base,
    kind: 'wingWhoosh',
    inFlight: true,
    notificationVolume: 0.8,
  });
  assert.equal(night.play, false);
});

test('compose notification sound: honors mute and hidden tab without changing user prefs', () => {
  const allowed = composeNotificationSound({
    mode: 'on',
    now: noon,
    baseChannels: base,
  });
  assert.equal(allowed.play, true);

  const muted = composeNotificationSound({
    mode: 'on',
    now: noon,
    baseChannels: base,
    muted: true,
  });
  assert.equal(muted.play, false);
  assert.equal(muted.reason, 'muted');

  const hidden = composeNotificationSound({
    mode: 'on',
    now: noon,
    baseChannels: base,
    tabVisible: false,
  });
  assert.equal(hidden.play, false);

  const validation = composeNotificationSound({
    mode: 'on',
    now: noon,
    baseChannels: base,
    automatedValidation: true,
  });
  assert.equal(validation.play, false);
  assert.equal(validation.reason, 'automated-validation');
});

test('mutation guard: composeEventSpeech must pass presence.voice not always true', () => {
  const broken = composeEventSpeech({
    mode: 'quiet',
    now: noon,
    baseChannels: base,
    importance: 1,
    kind: 'chatReply',
    message: 'test',
  });
  assert.notEqual(broken.presence.voice, true);
  assert.equal(broken.speak, null);
});
