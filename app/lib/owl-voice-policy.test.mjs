import test from 'node:test';
import assert from 'node:assert/strict';
import {
  capSpokenText,
  createSpeechLedger,
  decideEventSpeech,
  effectiveSpeechVolume,
  migrateVoicePolicy,
  stripCallSignPrefixes,
} from './owl-voice-policy.mjs';

test('migrateVoicePolicy keeps repeats disabled by default', () => {
  assert.equal(migrateVoicePolicy({ allowSpeechRepeats: true }).allowSpeechRepeats, true);
  assert.equal(migrateVoicePolicy({}).allowSpeechRepeats, false);
  assert.equal(migrateVoicePolicy(null).routineVisualOnly, true);
});

test('stripCallSignPrefixes removes Luna call sign without renaming projects', () => {
  assert.equal(stripCallSignPrefixes('Луна, новый цикл на Vabes'), 'новый цикл на Vabes');
  assert.equal(stripCallSignPrefixes('Luna: release done'), 'release done');
  assert.equal(stripCallSignPrefixes('Луна Луна, снова'), 'снова');
  assert.equal(stripCallSignPrefixes('проект Луна работает'), 'проект Луна работает');
});

test('effectiveSpeechVolume never exceeds user preference', () => {
  assert.equal(effectiveSpeechVolume(0.5), 0.3);
  assert.equal(effectiveSpeechVolume(0.2), 0.12);
  assert.equal(effectiveSpeechVolume(1), 0.6);
});

test('routine events stay visual-only with zero spoken prefix on repeat', () => {
  const ledger = createSpeechLedger();
  const msg = 'Луна, выпуск завершён';
  const first = decideEventSpeech({
    eventId: 'release:1',
    importance: 3,
    message: msg,
    ledger,
    nowMs: 1_000,
  });
  assert.equal(first.speak, null);
  assert.equal(first.reason, 'visual-only-routine');
  assert.equal(first.visual, true);

  const second = decideEventSpeech({
    eventId: 'release:1',
    importance: 3,
    message: msg,
    ledger: first.ledger,
    nowMs: 2_000,
  });
  assert.equal(second.speak, null);
  assert.equal(stripCallSignPrefixes(msg), 'выпуск завершён');
});

test('critical event may speak once with stripped capped text and soft volume', () => {
  const long = 'Луна, ' + 'критично '.repeat(20);
  const out = decideEventSpeech({
    eventId: 'alert:1',
    importance: 1,
    message: long,
    userVolume: 0.9,
    nowMs: 10_000,
  });
  assert.ok(out.speak);
  assert.ok(!out.spokenText.toLowerCase().startsWith('луна'));
  assert.ok(out.spokenText.length <= 45);
  assert.ok(out.volume < 0.9);
  assert.equal(out.reason, 'allowed');

  const again = decideEventSpeech({
    eventId: 'alert:1',
    importance: 1,
    message: long,
    ledger: out.ledger,
    nowMs: 11_000,
  });
  assert.equal(again.speak, null);
  assert.equal(again.reason, 'event-dedupe');
});

test('recording and mute suppress speech but keep visual', () => {
  const base = {
    eventId: 'dec:1',
    importance: 1,
    message: 'Нужен ответ',
    nowMs: 20_000,
  };
  const rec = decideEventSpeech({ ...base, recording: true });
  assert.equal(rec.speak, null);
  assert.equal(rec.reason, 'recording');
  assert.equal(rec.visual, true);

  const muted = decideEventSpeech({ ...base, muted: true, presenceVoice: false });
  assert.equal(muted.speak, null);
  assert.equal(muted.reason, 'muted-or-presence');
});

test('solicited chat replies may speak without routine gate', () => {
  const out = decideEventSpeech({
    kind: 'chatReply',
    importance: 3,
    message: 'Луна, вот ответ',
    nowMs: 30_000,
  });
  assert.equal(out.speak, capSpokenText('Луна, вот ответ', 'ru'));
  assert.equal(out.reason, 'solicited');
});

test('mutation guard: disabling routineVisualOnly must not skip dedupe on repeats', () => {
  const policy = migrateVoicePolicy({ routineVisualOnly: false, allowSpeechRepeats: false });
  let ledger = createSpeechLedger();
  const msg = 'Луна, лимит провайдера';
  const first = decideEventSpeech({
    eventId: 'lane:1',
    importance: 2,
    message: msg,
    policy,
    ledger,
    nowMs: 40_000,
  });
  assert.ok(first.speak);
  const second = decideEventSpeech({
    eventId: 'lane:1',
    importance: 2,
    message: msg,
    policy,
    ledger: first.ledger,
    nowMs: 41_000,
  });
  assert.equal(second.speak, null);
  assert.equal(second.reason, 'event-dedupe');
});
