import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createLifeSoundLedger,
  decideLifeSound,
  lifeSoundVolume,
  migrateLifeSoundPolicy,
  wingWhooshVolume,
} from './owl-life-sounds.mjs';

test('migrateLifeSoundPolicy defaults life sounds on and quiet', () => {
  assert.equal(migrateLifeSoundPolicy({}).enabled, true);
  assert.equal(migrateLifeSoundPolicy(null).minIdleGapMs, 45_000);
  assert.equal(migrateLifeSoundPolicy({ enabled: false }).enabled, false);
});

test('lifeSoundVolume stays within notification level and 15–25% band', () => {
  const vol = lifeSoundVolume(0.8, migrateLifeSoundPolicy({}), () => 0);
  assert.ok(vol <= 0.8);
  assert.ok(vol >= 0.8 * 0.15 - 1e-9);
  assert.ok(vol <= 0.8 * 0.25 + 1e-9);
});

test('quiet hours and notification block life sounds', () => {
  const base = {
    kind: 'idleMicro',
    nowMs: 100_000,
    ledger: createLifeSoundLedger(),
    notificationVolume: 0.6,
  };
  const quiet = decideLifeSound({ ...base, scheduledQuietBlocksAudio: true });
  assert.equal(quiet.play, false);
  assert.equal(quiet.reason, 'quiet-hours');

  const notify = decideLifeSound({ ...base, notificationActive: true });
  assert.equal(notify.play, false);
  assert.equal(notify.reason, 'notification');
});

test('idle micro respects gap and global 10-minute cap', () => {
  const policy = migrateLifeSoundPolicy({
    minIdleGapMs: 15_000,
    maxIdleGapMs: 15_000,
    maxLifeSoundsPer10Min: 6,
  });
  let ledger = createLifeSoundLedger();
  let t = 0;
  for (let i = 0; i < 6; i += 1) {
    const out = decideLifeSound({
      kind: 'idleMicro',
      nowMs: t,
      ledger,
      policy,
      rng: () => 0,
      notificationVolume: 0.5,
    });
    assert.equal(out.play, true, `play at ${t}`);
    ledger = out.ledger;
    t += 15_000;
  }
  const capped = decideLifeSound({
    kind: 'idleMicro',
    nowMs: t,
    ledger,
    policy,
    rng: () => 0,
  });
  assert.equal(capped.play, false);
  assert.equal(capped.reason, 'cap-10min');

  const cooldown = decideLifeSound({
    kind: 'idleMicro',
    nowMs: 0,
    ledger: createLifeSoundLedger(),
    policy,
    rng: () => 0,
  });
  assert.equal(cooldown.play, true);
  const tooSoon = decideLifeSound({
    kind: 'idleMicro',
    nowMs: 5000,
    ledger: cooldown.ledger,
    policy,
    rng: () => 0,
  });
  assert.equal(tooSoon.play, false);
  assert.equal(tooSoon.reason, 'idle-cooldown');
});

test('tiny vocal at most once per 10 minutes', () => {
  let ledger = createLifeSoundLedger();
  const first = decideLifeSound({ kind: 'tinyVocal', nowMs: 1_000, ledger });
  assert.equal(first.play, true);
  ledger = first.ledger;
  const second = decideLifeSound({ kind: 'tinyVocal', nowMs: 2_000, ledger });
  assert.equal(second.play, false);
  assert.equal(second.reason, 'tiny-vocal-cap');
});

test('wing whoosh only during flight and stays very quiet', () => {
  const ground = decideLifeSound({ kind: 'wingWhoosh', nowMs: 0, inFlight: false });
  assert.equal(ground.play, false);
  assert.equal(ground.reason, 'not-in-flight');

  const wing = decideLifeSound({
    kind: 'wingWhoosh',
    nowMs: 0,
    inFlight: true,
    notificationVolume: 1,
  });
  assert.equal(wing.play, true);
  assert.ok(wing.volume <= wingWhooshVolume(1));
  assert.ok(wing.volume <= 0.12 + 1e-9);
});

test('mutation guard: raising maxLifeSoundsPer10Min must not bypass idle cooldown', () => {
  const policy = migrateLifeSoundPolicy({ maxLifeSoundsPer10Min: 99 });
  let ledger = createLifeSoundLedger();
  const first = decideLifeSound({
    kind: 'idleMicro',
    nowMs: 0,
    policy,
    ledger,
    rng: () => 0,
  });
  assert.equal(first.play, true);
  const second = decideLifeSound({
    kind: 'idleMicro',
    nowMs: 1_000,
    policy,
    ledger: first.ledger,
    rng: () => 0,
  });
  assert.equal(second.play, false);
  assert.equal(second.reason, 'idle-cooldown');
});
