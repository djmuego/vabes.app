import { MUTED_LOOK, MUTE_FADE_S } from './scene-tuning';
import type { SceneView } from './scene-state';

export type MotionMode = 'rest' | 'listening' | 'thinking' | 'speaking' | 'working' | 'waiting' | 'asleep' | 'private' | 'offline';
/**
 * The one source of truth for the look of the sphere, on the main screen and in the widget alike:
 * every renderer reads this mode, nobody decides «is Luna asleep» from separate flags.
 * Privacy still wins over everything (fail-closed). The states of the core outrank the microphone level
 * (review H1, 21.10): a noisy room must never hide «thinking» or «waiting for yes», so the level only
 * strengthens «listening» and never overrides a state the core reported.
 * «Слушаю позывной» (wake standby, session not open) is plain `rest`: the full, breathing sphere.
 */
export function motionMode(view: SceneView): MotionMode {
  if (view.privacy) return 'private';
  if (!view.online) return 'offline';
  if (view.speaking || view.outputLevel > .01) return 'speaking';
  if (view.permission || view.links.some(link => link.status === 'awaiting_confirmation')) return 'waiting';
  if (view.processing) return 'thinking';
  if (view.listening || view.inputLevel > .01) return 'listening';
  if (view.links.some(link => link.flow)) return 'working';
  return view.micOn ? 'rest' : 'asleep';
}
export function beamPower(view: SceneView) {
  const mode = motionMode(view);
  return mode === 'speaking' ? 1 : 0;
}
/**
 * How present the sphere is in a mode: only privacy and error / unavailable mute it (and never below
 * MUTED_LOOK, i.e. half). Mic off sleeps through slow rotation, not through brightness.
 */
export function lookOf(mode: MotionMode): { presence: number; mute: number } {
  return mode === 'private' ? MUTED_LOOK.private : mode === 'offline' ? MUTED_LOOK.offline : { presence: 1, mute: 0 };
}
export const createHybridMotion = () => ({
  time: 0, travel: 0, angle: 0, speed: 1, scale: 1, tiltX: 0, tiltY: 0,
  mode: 'rest' as MotionMode, listening: 0, thinking: 0, speaking: 0, working: 0, waiting: 0,
  input: 0, output: 0, wave: 0, error: 0, errorAge: .4, errorKey: undefined as string | undefined,
  presence: 1, mute: 0,
});
export type HybridMotion = ReturnType<typeof createHybridMotion>;
const patterns = ['listening', 'thinking', 'speaking', 'working', 'waiting'] as const;
/** Shared visual clock only; controller state and task execution are never changed here. */
export function advanceHybrid(state: HybridMotion, rawDelta: number, view: SceneView, reduced: boolean, pointer: readonly number[]) {
  const delta = Math.min(.05, Math.max(0, rawDelta)), mode = motionMode(view);
  state.mode = mode;
  // Presence and mute ease on their own 400 ms clock, so entering or leaving privacy / error is not a hard cut;
  // a static draw (delta 0) and reduced motion snap to the target, a muted look is never shown late.
  const look = lookOf(mode), ease = reduced || delta === 0 ? 1 : 1 - Math.exp(-delta / (MUTE_FADE_S / 3));
  state.presence += (look.presence - state.presence) * ease;
  state.mute += (look.mute - state.mute) * ease;
  const frozen = mode === 'private' || mode === 'offline' || mode === 'asleep';
  if (frozen || reduced) {
    for (const key of patterns) state[key] = !frozen && mode === key ? 1 : 0;
    state.input = state.output = state.wave = 0;
    state.error = reduced && !frozen && view.errorKey ? .6 : 0;
    state.scale = 1;
    // Events hidden by privacy/reduced motion must not replay on resume.
    state.errorKey = view.errorKey; state.errorAge = .4;
    // A sleeping sphere still turns, barely (map §21: «almost stopped»): a screen frozen dead reads as a
    // hung application. «Reduce motion» stays a frame without any movement.
    // Vabes ambient presentation stays alive without claiming microphone or task activity.
    // Privacy and reduced motion keep a fully static pose.
    if (!reduced && mode !== 'private') {
      state.time += delta * 1.6;
      state.travel += delta * 1.5;
      state.angle += delta * Math.PI * 2 / 70;
      state.scale = 1 + .012 * Math.sin(state.time * Math.PI * 2 / 5.5);
    }
    return;
  }
  for (const key of patterns) {
    const target = +(mode === key), distance = delta / .4;
    state[key] += Math.max(-distance, Math.min(distance, target - state[key]));
  }
  // Luna's voice — 40 ms, so the brightness follows the syllables with a lag <= 50 ms; the owner's microphone
  // is smoothed twice as gently, otherwise room noise makes the glow twitch.
  state.input += ((mode === 'listening' ? view.inputLevel : 0) - state.input) * (1 - Math.exp(-delta / .08));
  state.output += ((mode === 'speaking' ? view.outputLevel : 0) - state.output) * (1 - Math.exp(-delta / .04));
  if (view.errorKey && view.errorKey !== state.errorKey) { state.errorKey = view.errorKey; state.errorAge = 0; }
  state.errorAge += delta;
  state.error = state.errorAge < .4 ? Math.sin(Math.PI * state.errorAge / .4) : 0;
  state.time += delta;
  state.speed = 1 + .5 * state.working - .75 * state.waiting + 1.5 * state.thinking;
  state.travel += delta * state.speed;
  // Thinking spins Luna up (map §21: «rotation accelerates»), it does not freeze the silhouette.
  state.angle += delta * (1 + .5 * state.working - .75 * state.waiting + 1.2 * state.thinking) * Math.PI * 2 / 108;
  const rest = 1 - Math.max(...patterns.map(key => state[key]));
  state.scale = Math.max(.97, Math.min(1.04, 1 + .015 * Math.sin(state.time * Math.PI * 2 / 9) * rest - .03 * state.input + .04 * state.output));
  state.wave = state.output - state.input;
  const follow = 1 - Math.exp(-delta / .5), limit = Math.PI / 60;
  state.tiltX += (Math.max(-1, Math.min(1, pointer[1])) * limit - .025 * state.listening - state.tiltX) * follow * (1 - state.thinking);
  state.tiltY += (Math.max(-1, Math.min(1, pointer[0])) * limit - state.tiltY) * follow * (1 - state.thinking);
}
