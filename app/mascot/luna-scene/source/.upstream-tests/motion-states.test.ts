import { expect, it } from 'vitest';
import { advanceHybrid, createHybridMotion, lookOf, motionMode, beamPower } from './hybrid-motion';
import { MUTED_LOOK } from './scene-tuning';
import { deriveScene, observeTasks, type SceneInput } from './scene-state';

/** `capturing` — открытый голосовой сеанс; по умолчанию микрофон разрешён, но сеанса нет. */
const scene = (patch: Partial<SceneInput> = {}) => deriveScene({ online: true, micOn: true, capturing: false, privacy: false, processing: false, inputLevel: 0, outputLevel: 0, tasks: [], ...patch });
const task = { id: 'real-task', executor: 'codex', status: 'running' as const, updatedAt: '2026-10-17T00:00:00Z' };
const step = (m: ReturnType<typeof createHybridMotion>, v = scene(), seconds = 1) => { for (let i = 0; i < seconds * 100; i++) advanceHybrid(m, .01, v, false, [0, 0]); };
it('prioritizes privacy, no core, output, permission, processing, an open mic, work, sleep, rest', () => {
  const input: Partial<SceneInput> = { tasks: [task], capturing: true, processing: true, permission: true, inputLevel: .8, outputLevel: .7 };
  expect(motionMode(scene({ ...input, privacy: true }))).toBe('private');
  expect(motionMode(scene({ ...input, online: false }))).toBe('offline');
  expect(motionMode(scene(input))).toBe('speaking');
  // Review H1: the states the core reported outrank the microphone level, so a noisy room hides none of them.
  expect(motionMode(scene({ ...input, outputLevel: 0 }))).toBe('waiting');
  expect(motionMode(scene({ ...input, outputLevel: 0, permission: false }))).toBe('thinking');
  expect(motionMode(scene({ ...input, outputLevel: 0, permission: false, processing: false }))).toBe('listening');
  expect(motionMode(scene({ capturing: true, tasks: [task] }))).toBe('listening');
  expect(motionMode(scene({ tasks: [task] }))).toBe('working');
  expect(motionMode(scene({ micOn: false }))).toBe('asleep');
  expect(motionMode(scene())).toBe('rest');
});
it('H1: room noise on an open microphone never masks «thinking» or «waiting for yes»', () => {
  // The review's scenario: the owner has finished, the core says thinking, the room still gives an RMS of 0.01-0.02.
  for (const inputLevel of [.011, .02, .3, 1]) {
    expect(motionMode(scene({ capturing: true, processing: true, inputLevel }))).toBe('thinking');
    expect(motionMode(scene({ capturing: true, permission: true, inputLevel }))).toBe('waiting');
    expect(motionMode(scene({ capturing: true, tasks: [{ ...task, status: 'awaiting_confirmation' }], inputLevel }))).toBe('waiting');
  }
  // The lab and the app feed a level only while listening: with no session the level alone still reads as listening.
  expect(motionMode(scene({ capturing: true, inputLevel: .02 }))).toBe('listening');
});
it('keeps thinking, speaking, waiting and work visible while the microphone is switched off (B7)', () => {
  expect(motionMode(scene({ micOn: false, processing: true }))).toBe('thinking');
  expect(motionMode(scene({ micOn: false, speaking: true }))).toBe('speaking');
  expect(motionMode(scene({ micOn: false, permission: true }))).toBe('waiting');
  expect(motionMode(scene({ micOn: false, tasks: [task] }))).toBe('working');
  // Приват глушит и речь, и обработку: это не «спит», а «ничего не показываю».
  expect(motionMode(scene({ privacy: true, processing: true, speaking: true, tasks: [task] }))).toBe('private');
});
it('reaches every state in one conversation and leaves none of them burning', () => {
  const m = createHybridMotion();
  const script: [string, Partial<SceneInput>][] = [
    ['rest', {}], ['listening', { capturing: true }], ['thinking', { capturing: true, processing: true }],
    ['speaking', { capturing: true, speaking: true, outputLevel: .6 }], ['waiting', { capturing: true, permission: true }],
    ['working', { tasks: [task] }], ['asleep', { micOn: false }], ['private', { privacy: true }], ['offline', { online: false }], ['rest', {}],
  ];
  for (const [expected, patch] of script) {
    step(m, scene(patch), .45); // переход укладывается в 450 мс
    expect(m.mode).toBe(expected);
    for (const key of ['listening', 'thinking', 'speaking', 'working', 'waiting'] as const) {
      expect(m[key]).toBe(expected === key ? 1 : 0);
    }
  }
});
it('settles transitions in 400ms, follows Luna\'s voice within 50ms and opposite wave directions', () => {
  const m = createHybridMotion();
  step(m, scene({ outputLevel: 1 }), .4);
  expect(m.speaking).toBe(1); expect(m.output).toBeCloseTo(1 - Math.exp(-10), 3);
  // 40 мс постоянная: за 50 мс яркость проходит больше 70% пути к новой амплитуде
  const quiet = createHybridMotion(); step(quiet, scene({ outputLevel: 1 }), .05);
  expect(quiet.output).toBeGreaterThan(.7);
  expect(m.scale).toBeGreaterThan(1.03); expect(m.wave).toBeGreaterThan(0);
  step(m, scene({ capturing: true, inputLevel: 1 }), .4);
  expect(m.listening).toBe(1); expect(m.speaking).toBe(0);
  expect(m.scale).toBeLessThan(.98); expect(m.wave).toBeLessThan(0);
});
it('spins up while thinking and keeps the silhouette steady', () => {
  const m = createHybridMotion(); step(m, scene({ processing: true }));
  const angle = m.angle, travel = m.travel, time = m.time;
  step(m, scene({ processing: true }));
  const seconds = m.time - time;
  // 2,2 оборотной скорости покоя (карта §21: «вращение ускоряется»), а не остановка
  expect(m.angle - angle).toBeCloseTo(2.2 * Math.PI * 2 / 108 * seconds, 5);
  expect(m.scale).toBe(1); // форма не раздувается — ускоряется только вращение
  expect(m.travel - travel).toBeCloseTo(2.5 * seconds);
});
it('bounds deformation through transitions as well as at settled speech levels', () => {
  const m = createHybridMotion(); step(m, scene(), 1.7);
  for (const v of [scene({ outputLevel: 1 }), scene(), scene({ capturing: true, inputLevel: 1 })]) {
    for (let i = 0; i < 50; i++) {
      advanceHybrid(m, .01, v, false, [0, 0]);
      expect(m.scale).toBeGreaterThanOrEqual(.97);
      expect(m.scale).toBeLessThanOrEqual(1.04);
    }
  }
});
it('stops waves, travel and pointer for mic off, privacy, offline and reduced motion', () => {
  for (const reason of ['mic', 'privacy', 'offline', 'reduced']) {
    const m = createHybridMotion(); step(m, scene({ outputLevel: .8 }));
    const clocks = [m.travel, m.tiltX, m.tiltY], spun = m.angle;
    // С выключенным микрофоном Луна всё ещё может говорить (B7) — спит она, только когда молчит.
    const v = scene({ micOn: reason !== 'mic', privacy: reason === 'privacy', online: reason !== 'offline', outputLevel: reason === 'mic' ? 0 : 1 });
    advanceHybrid(m, 1, v, reason === 'reduced', [1, 1]);
    expect([m.travel, m.tiltX, m.tiltY]).toEqual(clocks);
    expect(m.wave).toBe(0);
    // «Уменьшить движение» — ни одного движения; спящая сфера ползёт на 0,12 скорости покоя
    // (кадр урезан до 50 мс), чтобы не выглядеть зависшей.
    if (reason === 'reduced') { expect(m.angle).toBe(spun); expect(m.speaking).toBe(1); }
    else expect(m.angle - spun).toBeCloseTo(.05 * .12 * Math.PI * 2 / 108, 6);
  }
});
it('flashes each error once for 400ms, then rests even if the error remains', () => {
  const m = createHybridMotion(), v = scene({ errorKey: 'wire:failed:1' });
  step(m, v, .1); expect(m.error).toBeGreaterThan(0);
  step(m, v, .4); expect(m.error).toBe(0); expect(m.mode).toBe('rest');
  step(m, v); expect(m.error).toBe(0);
});
it('does not replay failed tasks from snapshots or stale/duplicate updates', () => {
  const failed = { ...task, status: 'failed' as const };
  expect(observeTasks(new Map(), [failed], true).effects).toEqual([]);
  const update = observeTasks(new Map(), [failed], false);
  expect(update.effects[0]?.kind).toBe('error');
  expect(observeTasks(update.tasks, [failed], false).effects).toEqual([]);
});
it('removes the beam except for a short speaking glint', () => {
  expect(beamPower(scene())).toBe(0);
  expect(beamPower(scene({ processing: true }))).toBe(0);
  expect(beamPower(scene({ capturing: true, inputLevel: .8 }))).toBe(0);
  expect(beamPower(scene({ outputLevel: .8 }))).toBeGreaterThan(beamPower(scene()));
  expect(beamPower(scene({ tasks: [task] }))).toBe(0);
  expect(beamPower(scene({ privacy: true, outputLevel: 1 }))).toBe(0);
  expect(beamPower(scene({ micOn: false, tasks: [task] }))).toBe(0);
});

it('B6: an open conversation in a quiet room shows listening; the call-sign standby stays at rest', () => {
  // `capturing` is an open voice conversation (WorkspaceScene: voice.active and the mode is not the call-sign wait).
  expect(motionMode(scene({ capturing: true }))).toBe('listening');
  expect(motionMode(scene({ capturing: false }))).toBe('rest');
  expect(motionMode(scene({ capturing: true, processing: true }))).toBe('thinking');
  expect(motionMode(scene({ capturing: true, privacy: true }))).toBe('private');
  expect(motionMode(scene({ capturing: true, micOn: false }))).toBe('asleep');
});

const MODES = ['rest', 'listening', 'thinking', 'speaking', 'working', 'waiting', 'asleep', 'private', 'offline'] as const;
it('owner rule 1+3 (21.10): the photo is never dimmed by a state — only privacy and error mute it, never below half', () => {
  for (const mode of MODES) {
    const look = lookOf(mode);
    expect(look.presence).toBeGreaterThanOrEqual(.5);
    expect(look.presence < 1).toBe(mode === 'private' || mode === 'offline');
    expect(look.mute > 0).toBe(mode === 'private' || mode === 'offline');
  }
  // the muted looks stay a sphere, not a wireframe, and mic off sleeps through motion only
  expect(MUTED_LOOK.private.presence).toBeGreaterThanOrEqual(.5);
  expect(MUTED_LOOK.offline.presence).toBeGreaterThanOrEqual(.5);
  expect(lookOf('asleep')).toEqual({ presence: 1, mute: 0 });
});
it('owner rule 2 (21.10): «Слушаю позывной» is the full rest look, not sleep and not privacy', () => {
  // Wake standby: the voice session is armed, the microphone is on, no conversation is open, the core is idle.
  const standby = scene({ micOn: true, capturing: false, processing: false });
  expect(motionMode(standby)).toBe('rest');
  const m = createHybridMotion();
  step(m, standby, 2);
  expect(m.mode).toBe('rest');
  expect(m.presence).toBe(1);
  expect(m.mute).toBe(0);
  expect(m.scale).not.toBe(1); // the slow breathing is alive
});
it('fades the muted looks in and out within 450 ms instead of cutting, and snaps on a static draw', () => {
  const m = createHybridMotion();
  advanceHybrid(m, .05, scene({ privacy: true }), false, [0, 0]);
  expect(m.presence).toBeLessThan(1); expect(m.presence).toBeGreaterThan(MUTED_LOOK.private.presence); // mid-fade
  step(m, scene({ privacy: true }), .45);
  expect(m.presence).toBeCloseTo(MUTED_LOOK.private.presence, 1);
  step(m, scene(), .45);
  expect(m.presence).toBeCloseTo(1, 1); expect(m.mute).toBeCloseTo(0, 1);
  // first frame after mount / resume (delta 0) and reduced motion: the muted look is never shown late
  const fresh = createHybridMotion();
  advanceHybrid(fresh, 0, scene({ online: false }), false, [0, 0]);
  expect(fresh.presence).toBe(MUTED_LOOK.offline.presence);
  const reduced = createHybridMotion();
  advanceHybrid(reduced, .016, scene({ privacy: true }), true, [0, 0]);
  expect(reduced.presence).toBe(MUTED_LOOK.private.presence);
});
