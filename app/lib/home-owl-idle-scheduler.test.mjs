import assert from 'node:assert/strict';
import test from 'node:test';
import {
  HOME_IDLE_SCENE_IDS,
  HOME_OWL_REST_POSE,
  createHomeOwlIdleScheduler,
  nextHomeIdleBeat,
  pickHomeIdleSceneId,
  planDeterministicIdleSequence,
  shouldSuppressHomeIdle,
} from './home-owl-idle-scheduler.mjs';

test('shouldSuppressHomeIdle blocks speech, flight, work, and reduced motion', () => {
  assert.equal(shouldSuppressHomeIdle({ reducedMotion: true }), true);
  assert.equal(shouldSuppressHomeIdle({ talkTarget: 0.03 }), true);
  assert.equal(shouldSuppressHomeIdle({ flight: 0.05 }), true);
  assert.equal(shouldSuppressHomeIdle({ workingCount: 1 }), true);
  assert.equal(shouldSuppressHomeIdle({ directorActive: true }), true);
  assert.equal(shouldSuppressHomeIdle({ phase: 0, workingCount: 0 }), false);
});

test('pickHomeIdleSceneId never repeats the immediate previous id', () => {
  for (const last of HOME_IDLE_SCENE_IDS) {
    for (let i = 0; i < 20; i++) {
      const next = pickHomeIdleSceneId(last, i / 20);
      assert.notEqual(next, last);
      assert.ok(HOME_IDLE_SCENE_IDS.includes(next));
    }
  }
});

test('scheduler deterministic sequence uses at least three distinct eligible actions', () => {
  const { picks, restPose } = planDeterministicIdleSequence([0.1, 0.5, 0.9, 0.2, 0.6]);
  assert.ok(picks.length >= 3);
  assert.ok(new Set(picks).size >= 3);
  for (let i = 1; i < picks.length; i++) assert.notEqual(picks[i], picks[i - 1]);
  assert.deepEqual(restPose, HOME_OWL_REST_POSE);
});

test('pickNext returns null when suppressed and advances beat when allowed', () => {
  const sched = createHomeOwlIdleScheduler({ rng: () => 0 });
  assert.equal(sched.pickNext({ workingCount: 2 }), null);
  const pick = sched.pickNext({ phase: 10, workingCount: 0 });
  assert.ok(pick?.sceneId);
  assert.equal(pick.nextBeat, nextHomeIdleBeat(10, HOME_IDLE_SCENE_IDS.indexOf(pick.sceneId)));
});

test('mutation guard: allowing repeat would fail adjacent uniqueness check', () => {
  const brokenPick = (last) => last ?? 'curious';
  const picks = [];
  let last = null;
  for (let i = 0; i < 4; i++) {
    const id = brokenPick(last);
    picks.push(id);
    last = id;
  }
  const adjacentUnique = picks.every((id, i) => i === 0 || id !== picks[i - 1]);
  assert.equal(adjacentUnique, false);
});
