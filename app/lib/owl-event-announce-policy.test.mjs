import test from 'node:test';
import assert from 'node:assert/strict';
import { planEventAnnounceChat } from './owl-event-announce-policy.mjs';

test('planEventAnnounceChat: duplicate message rejected without second speak', () => {
  const state = { lastAnnounce: 0, lastAnnounceText: '' };
  const now = 1_500;
  const first = planEventAnnounceChat({
    state,
    message: 'same',
    now,
    voiceSettings: { speakEventsMode: 'all' },
  });
  assert.equal(first.accept, true);
  assert.equal(first.speak, true);
  const second = planEventAnnounceChat({
    state,
    message: 'same',
    now: now + 1000,
    voiceSettings: { speakEventsMode: 'all' },
  });
  assert.equal(second.accept, false);
  assert.equal(second.speak, false);
});

test('planEventAnnounceChat: important mode skips chat push speak flag for low importance', () => {
  const state = { lastAnnounce: 0, lastAnnounceText: '' };
  const plan = planEventAnnounceChat({
    state,
    message: 'minor',
    now: 50_000,
    importance: 3,
    voiceSettings: { speakEventsMode: 'important' },
  });
  assert.equal(plan.accept, true);
  assert.equal(plan.speak, false);
});
