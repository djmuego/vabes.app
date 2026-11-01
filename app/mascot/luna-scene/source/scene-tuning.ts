/**
 * Visual levels of the main scene after the owner review of 20.10: the sphere is the brightest object,
 * ropes to the executors are thinner and dimmer, the floor ripple stops reading as a shadow.
 * Every value says «was → now»; scene-tuning.test.ts pins the ratios between them.
 */

// ===== HYBRID BALANCE (owner, 21.10) =====================================================================
// The owner's verdict on the two builds: rc39 (no photo layer — a shader bug) is clean but dry and raw; rc36 has volume
// and glow but a wide bright band through the centre. Target: the photo as the base at ~60-75% of rc36 brightness, rim
// glow and threads kept, a dark deep centre with the stars left in, thin ribbons and a wireframe on top, nothing
// dominating, symmetric while it turns. Every number to retune after the owner's feedback is in THIS block. rc36 = 1.
// (The soft centre well was a stop-gap for the band; ЧАТ 3's clean texture, claude/scene-states B8/B9, is in since the
// scene-merge of 20.10 — retune or drop the well on the owner's next look.)

/** Photo brightness over the whole disc, relative to rc36 (rc36 = 1). */
export const PHOTO_BRIGHTNESS = .5;
/**
 * The dark centre. radius / softness are in sphere radii (1 = the rim); inside the well the broad, bright masses of
 * the photo (the wide S-band, haze) are dimmed to depth of their value while the fine detail — stars, threads — keeps
 * detailKeep of its strength (1 = untouched). mip is the blur level that separates «broad» from «fine».
 */
export const CENTRE_WELL = { radius: .55, softness: .5, depth: .22, detailKeep: .6, mip: 4 } as const;
/**
 * Optional softening of the vertical strip where the baked beam used to be (B8): inside the sphere the sharp photo is replaced
 * by its blurred value by this fraction. Stays 0: the clean texture of claude/scene-states has no beam and the shader no longer
 * repairs the centre column (image-core-seam.test.ts pins both); 1 would draw a dark, star-free lane.
 */
export const SEAM_SOFTEN = 0;
/** Procedural layer over the photo. hairline: opacity of the thin overlay bands (rc36 .5); wave / waveGlow: the four B9 ribbons and their bloom. */
export const RIBBON_GAIN = { hairline: .5, wave: 1.5, waveGlow: 3 } as const;
/** The wave ribbons fade to nothing inside this radius band (sphere radii): the middle stays dark. */
export const RIBBON_CENTRE_FADE = { from: .22, to: .62 } as const;
/** Opacity of the star nodes over the photo (rc36 .42). */
export const NODE_OPACITY = .42;
/**
 * The only muted looks: privacy and error / unavailable. Never below half of the full sphere, never a bare wireframe
 * (owner and architect, 21.10). presence scales every layer; mute desaturates towards cool grey-blue. Mic off is NOT here:
 * the sphere sleeps through slow rotation, not through brightness.
 */
export const MUTED_LOOK = { private: { presence: .6, mute: .35 }, offline: { presence: .6, mute: .5 } } as const;
/** Seconds the muted looks take to fade in and out (no hard cut). */
export const MUTE_FADE_S = .4;

// --- Sphere (ImageCore shader) ---
/** Photo multiplier. was .68 → now .92 (+35% brightness). Stays under SPHERE_CLIP so a white texel does not clip. */
export const SPHERE_BODY_GAIN = .92;
/** Darkest multiplier inside the disc, shadows keep their depth while the body gets lighter. was .46 → now .36 (more contrast). */
export const SPHERE_SHADOW_FLOOR = .36;
/** Cool additive lift of the middle of the disc (r < ~.4 of the plane). was 0 → .06 in widget v2 → now 0 again: the dark
 * centre of the B9 sphere (claude/scene-motion) must not be lifted; the architect fixed this at 0 when the branches were merged. */
export const SPHERE_CORE_LIFT = 0;
/** Per-channel ceiling of the sphere shader. was .95 → unchanged. */
export const SPHERE_CLIP = .95;
/** The moving light sweep adds this fraction to the body (shader constant `.08`, unchanged). */
export const SPHERE_SWEEP = .08;
/** What the old body gain was, for the ratio test. */
export const SPHERE_BODY_GAIN_BEFORE = .68;

// --- Ropes (LinkLayer) ---
/** Half width of the rope ribbon in CSS px. was 7 → now 4.5. */
export const ROPE_HALF_WIDTH_PX = 4.5;
/** White hairline in the middle of the rope. was 1.8 → now 1.2. */
export const ROPE_CORE_GAIN = 1.2;
/** Soft halo around the rope. was .24 → now .16. */
export const ROPE_HALO = .16;
/** Rope energy by link state. was .52 / 1 / .1 → now .38 / .72 / .07. */
export const ROPE_ENERGY = { idle: .38, active: .72, offline: .07 } as const;
/** Anchor dots and the travelling packet feed the bloom layer; their colour is dimmed. was 1 → now .55. */
export const ROPE_DOT_GAIN = .55;
/** Dot radii (end, middle). was .025 / .015 → now .018 / .011. */
export const ROPE_DOT_RADIUS = { end: .018, mid: .011 } as const;
/** Packet capsule radius. was .02 → now .014. */
export const ROPE_PACKET_RADIUS = .014;

/** The values the old shaders used, only to measure the new ones against. */
export const ROPE_BEFORE = { core: 1.8, halo: .24, energy: { idle: .52, active: 1, offline: .1 } } as const;

// --- Floor ripple under the sphere (Atmosphere) ---
/** Opacity multiplier of the concentric floor rings. was 1 → now .22 (still there, no longer a shadow). */
export const FLOOR_RIPPLE_POWER = .22;

/**
 * A number as a GLSL ES float literal. `0` or `1` pasted into a shader are ints, and `vec3 * 0` does not compile
 * (WebGL: "no operation '*' exists that takes a left-hand operand of type vec3 and a right operand of type int"):
 * the sphere then does not draw at all. Every tuning constant that goes into a shader string passes through here.
 */
export function glslFloat(value: number): string {
  if (!Number.isFinite(value)) throw new RangeError(`shader constant is not finite: ${value}`);
  return Number.isInteger(value) ? value.toFixed(1) : String(value);
}

/** Peak shader intensity of a rope for a colour whose brightest channel is `colourMax` (0..1). */
export function ropePeak(energy: number, core: number, halo: number, colourMax: number): number {
  return energy * (core + colourMax * (1 + halo));
}
