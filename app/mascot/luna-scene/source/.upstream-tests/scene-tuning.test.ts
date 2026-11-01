import { describe, expect, it } from 'vitest';
import {
  CENTRE_WELL, FLOOR_RIPPLE_POWER, glslFloat, MUTED_LOOK, MUTE_FADE_S, NODE_OPACITY, PHOTO_BRIGHTNESS, RIBBON_CENTRE_FADE, RIBBON_GAIN, SEAM_SOFTEN, ROPE_BEFORE, ROPE_CORE_GAIN, ROPE_DOT_GAIN, ROPE_ENERGY, ROPE_HALF_WIDTH_PX, ROPE_HALO,
  SPHERE_BODY_GAIN, SPHERE_BODY_GAIN_BEFORE, SPHERE_CLIP, SPHERE_CORE_LIFT, SPHERE_SHADOW_FLOOR, SPHERE_SWEEP, ropePeak,
} from './scene-tuning';

const BLUE = 1; // brightest linear channel of #7FD8FF
const GOLD = .91; // brightest linear channel of #F5C46B

describe('main scene levels', () => {
  it('lifts the sphere body by 30-40% and deepens the shadows', () => {
    const gain = SPHERE_BODY_GAIN / SPHERE_BODY_GAIN_BEFORE;
    expect(gain).toBeGreaterThanOrEqual(1.3);
    expect(gain).toBeLessThanOrEqual(1.4);
    expect(SPHERE_SHADOW_FLOOR).toBeLessThan(.46);
    // The centre of the sphere is not lifted any more (B9 dark centre, fixed at 0 on merge with claude/scene-motion).
    expect(SPHERE_CORE_LIFT).toBe(0);
  });

  it('does not clip more than before: a texel at 95% of full scale stays under the ceiling outside the light sweep', () => {
    expect(SPHERE_BODY_GAIN).toBeLessThanOrEqual(SPHERE_CLIP);
    expect((SPHERE_CLIP - SPHERE_CORE_LIFT) / SPHERE_BODY_GAIN).toBeGreaterThanOrEqual(.95);
    // during the sweep only the top few percent of the tonal range reaches the ceiling
    expect(SPHERE_CLIP / (SPHERE_BODY_GAIN * (1 + SPHERE_SWEEP))).toBeGreaterThanOrEqual(.95);
  });

  it('keeps ropes at 50-60% of their old brightness in every link state', () => {
    const before = ROPE_BEFORE;
    const cases = [
      [ROPE_ENERGY.idle, before.energy.idle, BLUE],
      [ROPE_ENERGY.active, before.energy.active, GOLD],
      [ROPE_ENERGY.offline, before.energy.offline, BLUE],
    ] as const;
    for (const [now, was, colour] of cases) {
      const ratio = ropePeak(now, ROPE_CORE_GAIN, ROPE_HALO, colour) / ropePeak(was, before.core, before.halo, colour);
      expect(ratio).toBeGreaterThanOrEqual(.5);
      expect(ratio).toBeLessThanOrEqual(.6);
    }
  });

  it('never lets a rope hairline or its bloom dots outshine the sphere', () => {
    const spherePeak = SPHERE_BODY_GAIN * (1 + SPHERE_SWEEP);
    expect(ROPE_ENERGY.active * ROPE_CORE_GAIN).toBeLessThan(spherePeak);
    expect(ROPE_ENERGY.idle).toBeLessThanOrEqual(.6 * spherePeak);
    expect(ROPE_DOT_GAIN).toBeLessThanOrEqual(.6);
  });

  it('draws ropes thinner than before (7 px half width) and the floor rings much quieter', () => {
    expect(ROPE_HALF_WIDTH_PX).toBeLessThanOrEqual(7 * .65);
    expect(FLOOR_RIPPLE_POWER).toBeLessThanOrEqual(.3);
  });
});

describe('hybrid balance (owner 21.10): one block of knobs, kept inside a range that cannot break the look', () => {
  it('keeps the photo a base, not a lamp and not a ghost', () => {
    expect(PHOTO_BRIGHTNESS).toBeGreaterThanOrEqual(.4);
    expect(PHOTO_BRIGHTNESS).toBeLessThanOrEqual(1);
    expect(SPHERE_BODY_GAIN * PHOTO_BRIGHTNESS).toBeLessThanOrEqual(SPHERE_CLIP);
    expect(SEAM_SOFTEN).toBeGreaterThanOrEqual(0);
    expect(SEAM_SOFTEN).toBeLessThanOrEqual(1);
  });

  it('keeps the centre well dark but not black, and inside the sphere', () => {
    expect(CENTRE_WELL.depth).toBeGreaterThan(0);
    expect(CENTRE_WELL.depth).toBeLessThan(.5); // dark and deep
    expect(CENTRE_WELL.detailKeep).toBeGreaterThanOrEqual(0);
    expect(CENTRE_WELL.detailKeep).toBeLessThanOrEqual(1);
    expect(CENTRE_WELL.radius - CENTRE_WELL.softness / 2).toBeGreaterThanOrEqual(0);
    expect(CENTRE_WELL.radius + CENTRE_WELL.softness / 2).toBeLessThanOrEqual(1); // the rim glow is never masked
    expect(CENTRE_WELL.mip).toBeGreaterThan(0);
  });

  it('draws a procedural layer that exists but never outshines the photo', () => {
    expect(RIBBON_GAIN.hairline).toBeGreaterThan(0);
    expect(RIBBON_GAIN.wave).toBeGreaterThan(0);
    expect(RIBBON_CENTRE_FADE.from).toBeLessThan(RIBBON_CENTRE_FADE.to);
    expect(RIBBON_CENTRE_FADE.to).toBeLessThan(1);
    expect(NODE_OPACITY).toBeGreaterThan(0);
    expect(NODE_OPACITY).toBeLessThanOrEqual(1);
  });

  it('mutes only privacy and error, never below half of the sphere (owner and architect rule 3)', () => {
    for (const look of [MUTED_LOOK.private, MUTED_LOOK.offline]) {
      expect(look.presence).toBeGreaterThanOrEqual(.5);
      expect(look.presence).toBeLessThan(1);
      expect(look.mute).toBeGreaterThan(0);
      expect(look.mute).toBeLessThanOrEqual(1);
    }
    expect(MUTE_FADE_S).toBeGreaterThanOrEqual(.25);
    expect(MUTE_FADE_S).toBeLessThanOrEqual(.45);
  });
});

describe('shader literals', () => {
  it('glslFloat never yields a bare integer: `vec3 * 0` does not compile in WebGL', () => {
    expect(glslFloat(0)).toBe('0.0');
    expect(glslFloat(1)).toBe('1.0');
    expect(glslFloat(.92)).toBe('0.92');
    for (const value of [SPHERE_BODY_GAIN, SPHERE_CLIP, SPHERE_CORE_LIFT, SPHERE_SHADOW_FLOOR]) expect(glslFloat(value)).toMatch(/\./);
    expect(() => glslFloat(Number.NaN)).toThrow(RangeError);
    expect(() => glslFloat(Number.POSITIVE_INFINITY)).toThrow(RangeError);
  });
  // The generated sources of every scene shader are linted in shader-source.test.ts (no bare integer for any tuning value).
});
