import test from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_ANNOUNCE_DEDUPE_MS, prepareAnnounceAccept } from './owl-announce-dedupe.mjs';

test('prepareAnnounceAccept rejects empty message', () => {
  const state = { lastAnnounce: 0, lastAnnounceText: '' };
  assert.deepEqual(prepareAnnounceAccept(state, '  ', 1000), { accept: false, msg: '' });
  assert.equal(state.lastAnnounce, 0);
});

test('prepareAnnounceAccept accepts first message and records timestamp', () => {
  const state = { lastAnnounce: 0, lastAnnounceText: '' };
  const now = 50_000;
  assert.deepEqual(prepareAnnounceAccept(state, 'Cycle done', now), {
    accept: true,
    msg: 'Cycle done',
  });
  assert.equal(state.lastAnnounce, now);
  assert.equal(state.lastAnnounceText, 'Cycle done');
});

test('prepareAnnounceAccept suppresses identical message within ten minutes', () => {
  const state = { lastAnnounce: 100_000, lastAnnounceText: 'Same alert' };
  const within = 100_000 + DEFAULT_ANNOUNCE_DEDUPE_MS - 1;
  assert.deepEqual(prepareAnnounceAccept(state, 'Same alert', within), {
    accept: false,
    msg: 'Same alert',
  });
  assert.equal(state.lastAnnounce, 100_000);
});

test('prepareAnnounceAccept allows same message after window elapses', () => {
  const state = { lastAnnounce: 100_000, lastAnnounceText: 'Same alert' };
  const after = 100_000 + DEFAULT_ANNOUNCE_DEDUPE_MS;
  assert.deepEqual(prepareAnnounceAccept(state, 'Same alert', after), {
    accept: true,
    msg: 'Same alert',
  });
  assert.equal(state.lastAnnounce, after);
});

test('prepareAnnounceAccept allows distinct messages without waiting', () => {
  const state = { lastAnnounce: 200_000, lastAnnounceText: 'First' };
  assert.deepEqual(prepareAnnounceAccept(state, 'Second', 200_500), {
    accept: true,
    msg: 'Second',
  });
});

test('mutation guard: skipping lastAnnounce update breaks duplicate suppression', () => {
  const broken = (state, message, now, windowMs = DEFAULT_ANNOUNCE_DEDUPE_MS) => {
    const msg = String(message ?? '').trim();
    if (!msg) return { accept: false, msg: '' };
    if (msg === state.lastAnnounceText && now - state.lastAnnounce < windowMs) {
      return { accept: false, msg };
    }
    state.lastAnnounceText = msg;
    return { accept: true, msg };
  };
  const state = { lastAnnounce: 0, lastAnnounceText: '' };
  const t0 = 1_761_900_000_000;
  assert.equal(broken(state, 'dup', t0).accept, true);
  assert.equal(
    broken(state, 'dup', t0 + 5000).accept,
    true,
    'bug: duplicate accepted when lastAnnounce stays zero so window never applies',
  );
  const fixed = { lastAnnounce: 0, lastAnnounceText: '' };
  assert.equal(prepareAnnounceAccept(fixed, 'dup', t0).accept, true);
  assert.equal(prepareAnnounceAccept(fixed, 'dup', t0 + 5000).accept, false);
});
