import assert from 'node:assert/strict';
import test from 'node:test';
import {
  applySoundEvent,
  classifySoundEvent,
  createSoundEventState,
  normalizeSoundSettings,
} from './sound-events.mjs';

const DAY = new Date('2026-11-04T12:00:00+07:00').getTime();

test('classify: ENV and memory blocks are silent', () => {
  assert.equal(classifySoundEvent({ line: 'BLOCKER ENV busy waiting slot' }), null);
  assert.equal(classifySoundEvent({ line: 'MEMORY-HOLD lane 1002 paused' }), null);
  assert.equal(classifySoundEvent({ line: 'MEMHOLD STOP for Luna release' }), null);
});

test('classify: NO-GO is wrong', () => {
  assert.equal(
    classifySoundEvent({ line: 'VERDICT: NO-GO cursor/W89 abc123 -- mutation' }),
    'wrong',
  );
});

test('classify: GO and GO-SEC are done', () => {
  assert.equal(classifySoundEvent({ line: 'VERDICT: GO cursor/X deadbeef' }), 'done');
  assert.equal(classifySoundEvent({ line: 'VERDICT: GO-SEC codex/Y' }), 'done');
});

test('150 ENV-style board lines produce zero plays', () => {
  let state = createSoundEventState();
  let plays = 0;
  for (let i = 0; i < 150; i += 1) {
    const { state: next, play } = applySoundEvent(state, {
      line: `BLOCKER K TASK-${i} ENV busy memory hold provider-limit-wait`,
      project: 'vabes',
    }, DAY + i * 1000);
    state = next;
    if (play) plays += 1;
  }
  assert.equal(plays, 0);
});

test('one NO-GO yields exactly one wrong sound', () => {
  let state = createSoundEventState();
  const r = applySoundEvent(state, {
    line: 'ARCHITECT REVIEW FOO NO-GO at sha',
    project: 'vabes',
    lane: '1002',
    unit: 'FOO',
  }, DAY + 1_000);
  assert.equal(r.play, 'wrong');
  assert.equal(r.state.ring.length, 1);
  assert.equal(r.state.ring[0].class, 'wrong');
});

test('burst of five GO within 10s yields one done sound', () => {
  let state = createSoundEventState();
  const times = [0, 2000, 4000, 6000, 8000];
  let doneCount = 0;
  for (const t of times) {
    const r = applySoundEvent(state, {
      line: 'VERDICT: GO cursor/TEST cafebabe',
      project: 'luna',
    }, DAY + t);
    state = r.state;
    if (r.play === 'done') doneCount += 1;
  }
  assert.equal(doneCount, 1);
});

test('wrong gap 60s per lane+unit suppresses repeat', () => {
  let state = createSoundEventState();
  const ev = { line: 'VERDICT: NO-GO x', lane: '12', unit: 'BAR', project: 'vabes' };
  assert.equal(applySoundEvent(state, ev, DAY).play, 'wrong');
  state = applySoundEvent(state, ev, DAY + 10_000).state;
  assert.equal(applySoundEvent(state, ev, DAY + 20_000).play, null);
  assert.equal(applySoundEvent(state, ev, DAY + 61_000).play, 'wrong');
});

test('quiet hours suppress done but allow you', () => {
  const settings = normalizeSoundSettings({
    quietHours: { enabled: true, startHour: 23, endHour: 8, fullSilence: false },
  });
  let state = createSoundEventState(settings);
  const night = new Date('2026-11-04T23:30:00+07:00').getTime();
  assert.equal(
    applySoundEvent(state, { line: 'VERDICT: GO a', project: 'vabes' }, night).play,
    null,
  );
  state = createSoundEventState(settings);
  assert.equal(
    applySoundEvent(
      state,
      { line: 'QUESTION owner MONEY needed', project: 'vabes' },
      night,
    ).play,
    'you',
  );
});

test('project filter drops events outside selection', () => {
  const settings = normalizeSoundSettings({ selectedProjects: ['luna'] });
  let state = createSoundEventState(settings);
  assert.equal(
    applySoundEvent(state, { line: 'VERDICT: GO x', project: 'vabes' }, DAY).play,
    null,
  );
  assert.equal(
    applySoundEvent(state, { line: 'VERDICT: GO x', project: 'luna' }, DAY + 1000).play,
    'done',
  );
});

test('ring keeps last 20 entries', () => {
  let state = createSoundEventState();
  for (let i = 0; i < 25; i += 1) {
    state = applySoundEvent(
      state,
      { line: 'QUESTION owner ACCESS gate', project: 'vabes' },
      DAY + i * 120_000,
    ).state;
  }
  assert.equal(state.ring.length, 20);
  assert.match(state.ring[0].event, /ACCESS/);
});

test('deliberate mutation: merge gate suppresses second GO within 15s', () => {
  const ev = { line: 'VERDICT: GO z', project: 'x' };
  let state = createSoundEventState();
  assert.equal(applySoundEvent(state, ev, DAY).play, 'done');
  assert.equal(applySoundEvent(state, ev, DAY + 5000).play, null);

  state = createSoundEventState();
  assert.equal(applySoundEvent(state, ev, DAY).play, 'done');
  state.mergeUntil.done = 0;
  state.lastDoneAt = DAY - 60_000;
  assert.equal(applySoundEvent(state, ev, DAY + 5000).play, 'done');
});
