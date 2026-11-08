import test from 'node:test';
import assert from 'node:assert/strict';
import {
  normalizeSpeakEventsMode,
  shouldAnnounceEventVoice,
} from './owl-event-announce-scope.mjs';

test('normalizeSpeakEventsMode: legacy false → off', () => {
  assert.equal(normalizeSpeakEventsMode({ speakEvents: false }), 'off');
});

test('normalizeSpeakEventsMode: explicit all', () => {
  assert.equal(normalizeSpeakEventsMode({ speakEventsMode: 'all', speakEvents: false }), 'all');
});

test('shouldAnnounceEventVoice: important skips routine', () => {
  assert.equal(shouldAnnounceEventVoice({ mode: 'important', importance: 3 }), false);
  assert.equal(shouldAnnounceEventVoice({ mode: 'important', importance: 2 }), true);
  assert.equal(shouldAnnounceEventVoice({ mode: 'important', kind: 'alert' }), true);
});

test('shouldAnnounceEventVoice: all speaks routine', () => {
  assert.equal(shouldAnnounceEventVoice({ mode: 'all', importance: 3 }), true);
});

test('shouldAnnounceEventVoice: off never speaks', () => {
  assert.equal(shouldAnnounceEventVoice({ mode: 'off', kind: 'alert' }), false);
});
