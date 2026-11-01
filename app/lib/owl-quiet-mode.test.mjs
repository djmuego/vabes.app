import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_QUIET_SCHEDULE,
  isScheduledQuietWindow,
  migratePresenceMode,
  migrateQuietSchedule,
  resolveOwlPresence,
  scheduledNightSuppressesAudio,
} from './owl-quiet-mode.mjs';

test('presence mode migrates to on for unknown values', () => {
  assert.equal(migratePresenceMode('quiet'), 'quiet');
  assert.equal(migratePresenceMode('off'), 'off');
  assert.equal(migratePresenceMode('loud'), 'on');
  assert.equal(migratePresenceMode(null), 'on');
});

test('default schedule covers 23:00 through 07:59 local', () => {
  assert.deepEqual(migrateQuietSchedule(), { ...DEFAULT_QUIET_SCHEDULE });
  assert.equal(isScheduledQuietWindow(new Date(2026, 10, 1, 23, 0)), true);
  assert.equal(isScheduledQuietWindow(new Date(2026, 10, 1, 22, 59)), false);
  assert.equal(isScheduledQuietWindow(new Date(2026, 10, 2, 7, 59)), true);
  assert.equal(isScheduledQuietWindow(new Date(2026, 10, 2, 8, 0)), false);
});

test('quiet header mode blocks voice sound life sounds and flight', () => {
  const channels = resolveOwlPresence({
    mode: 'quiet',
    now: new Date(2026, 10, 1, 12, 0),
    baseChannels: { voice: true, text: true, thought: true, sound: true },
  });
  assert.equal(channels.voice, false);
  assert.equal(channels.sound, false);
  assert.equal(channels.lifeSounds, false);
  assert.equal(channels.allowFlight, false);
  assert.equal(channels.text, true);
  assert.equal(channels.dashboardText, true);
});

test('off header mode keeps dashboard text only', () => {
  const channels = resolveOwlPresence({
    mode: 'off',
    now: new Date(2026, 10, 1, 12, 0),
    baseChannels: { voice: true, text: true, thought: true, sound: true },
  });
  assert.equal(channels.voice, false);
  assert.equal(channels.sound, false);
  assert.equal(channels.owlBalloon, false);
  assert.equal(channels.dashboardText, true);
});

test('on mode respects night quiet unless wakeOnlyCritical and importance 1', () => {
  const night = new Date(2026, 10, 1, 23, 30);
  const schedule = { ...DEFAULT_QUIET_SCHEDULE, wakeOnlyCritical: false };
  const blocked = resolveOwlPresence({
    mode: 'on',
    schedule,
    now: night,
    eventImportance: 1,
    baseChannels: { voice: true, text: true, thought: false, sound: true },
  });
  assert.equal(blocked.voice, false);
  assert.equal(blocked.sound, false);
  assert.equal(blocked.lifeSounds, false);

  const criticalWake = resolveOwlPresence({
    mode: 'on',
    schedule: { ...DEFAULT_QUIET_SCHEDULE, wakeOnlyCritical: true },
    now: night,
    eventImportance: 1,
    baseChannels: { voice: true, text: true, thought: false, sound: true },
  });
  assert.equal(criticalWake.voice, true);
  assert.equal(criticalWake.sound, true);

  assert.equal(scheduledNightSuppressesAudio(schedule, night, 1), true);
  assert.equal(scheduledNightSuppressesAudio({ ...schedule, wakeOnlyCritical: true }, night, 1), false);
  assert.equal(scheduledNightSuppressesAudio({ ...schedule, wakeOnlyCritical: true }, night, 2), true);
});

test('on mode at noon keeps base sound when schedule is enabled', () => {
  const noon = new Date(2026, 10, 1, 12, 0);
  const channels = resolveOwlPresence({
    mode: 'on',
    schedule: DEFAULT_QUIET_SCHEDULE,
    now: noon,
    baseChannels: { voice: true, sound: true, text: true, thought: false },
  });
  assert.equal(channels.sound, true);
  assert.equal(channels.allowFlight, true);
});
