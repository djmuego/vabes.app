/**
 * W94 slice 1 — varied Home idle scene scheduling (no back-to-back repeat).
 * Suppresses during speech, flight, director scenes, reduced motion, and active work.
 */

export const HOME_IDLE_SCENE_IDS = Object.freeze([
  'curious',
  'preen',
  'bored',
  'stretch',
  'playful',
  'invite',
]);

/** Rest pose channels used by theme-motion natural rig at idle settle. */
export const HOME_OWL_REST_POSE = Object.freeze({
  wingL: 0,
  wingR: 0,
  headYaw: 0,
  headPitch: 0,
  headTilt: 0,
  eyeClose: 0,
  crouch: 0,
  footL: 0,
  footR: 0,
});

/**
 * @param {object} ctx
 * @returns {boolean}
 */
export function shouldSuppressHomeIdle(ctx = {}) {
  if (ctx.reducedMotion === true) return true;
  if (ctx.quietMode === true) return true;
  if (ctx.directorActive || ctx.directorListening) return true;
  if (Number(ctx.talkTarget ?? 0) >= 0.025) return true;
  if (Number(ctx.flight ?? 0) >= 0.03) return true;
  if (ctx.liftInfo) return true;
  if (ctx.dragging === true) return true;
  if (Number(ctx.workingCount ?? 0) > 0) return true;
  return false;
}

/**
 * @param {string|null} lastId
 * @param {number} rngUnit — [0, 1)
 * @returns {string}
 */
export function pickHomeIdleSceneId(lastId, rngUnit) {
  const pool = lastId
    ? HOME_IDLE_SCENE_IDS.filter((id) => id !== lastId)
    : [...HOME_IDLE_SCENE_IDS];
  if (!pool.length) return HOME_IDLE_SCENE_IDS[0];
  const u = Math.min(0.999999, Math.max(0, Number(rngUnit) || 0));
  return pool[Math.floor(u * pool.length)];
}

/**
 * @param {number} phase
 * @param {number} pickIndex — index within eligible pool for spacing variety
 */
export function nextHomeIdleBeat(phase, pickIndex = 0) {
  const p = Number(phase) || 0;
  const spread = 4 + (Math.abs(pickIndex) % 3) * 4;
  return p + 14 + spread;
}

/**
 * @param {{ rng?: () => number }} [options]
 */
export function createHomeOwlIdleScheduler(options = {}) {
  const rng = typeof options.rng === 'function' ? options.rng : Math.random;
  let lastSceneId = null;

  return {
    get lastSceneId() {
      return lastSceneId;
    },
    reset() {
      lastSceneId = null;
    },
    shouldSuppress(ctx) {
      return shouldSuppressHomeIdle(ctx);
    },
    pickNext(ctx = {}) {
      if (shouldSuppressHomeIdle(ctx)) return null;
      const eligible = lastSceneId
        ? HOME_IDLE_SCENE_IDS.filter((id) => id !== lastSceneId)
        : [...HOME_IDLE_SCENE_IDS];
      const u = rng();
      const sceneId = pickHomeIdleSceneId(lastSceneId, u);
      const pickIndex = eligible.indexOf(sceneId);
      lastSceneId = sceneId;
      return {
        sceneId,
        nextBeat: nextHomeIdleBeat(ctx.phase ?? 0, pickIndex >= 0 ? pickIndex : 0),
        restPose: HOME_OWL_REST_POSE,
      };
    },
  };
}

/**
 * Deterministic acceptance helper: at least three distinct scenes, no adjacent repeat.
 * @param {number[]} rngUnits — values in [0,1)
 */
export function planDeterministicIdleSequence(rngUnits) {
  const sched = createHomeOwlIdleScheduler({
    rng: (() => {
      let i = 0;
      return () => rngUnits[i++] ?? 0;
    })(),
  });
  const picks = [];
  for (let step = 0; step < Math.max(3, rngUnits.length); step++) {
    const pick = sched.pickNext({ phase: step * 20, workingCount: 0 });
    if (!pick) break;
    picks.push(pick.sceneId);
  }
  return { picks, restPose: HOME_OWL_REST_POSE };
}
