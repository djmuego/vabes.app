import { CORE_RADIUS } from './core-paths';
import { SPHERE_SCALE } from './sphere-variant';

/**
 * Compact mode of the main scene (the desktop widget): the same SceneCore / ImageCore sphere, drawn small,
 * capped at 30 FPS by the shared frame driver (low quality), without bloom, atmosphere or links.
 */

/** Scene units from the centre of the sphere to the rim of the photo disc. */
export const COMPACT_SPHERE_RADIUS = CORE_RADIUS * SPHERE_SCALE;
/** The thin privacy / mic ring sits at this radius (SceneCore), so the canvas must hold it. */
export const COMPACT_RING_RADIUS = 1.4;
/** Where the scene centre is: SceneCore puts the sphere at y = .6 and the camera has to look there. */
export const COMPACT_CENTRE_Y = .6;

export interface CompactScene {
  /** Diameter of the sphere in CSS px; the canvas around it is a little larger. */
  sphere: number;
}

/** Orthographic zoom (px per scene unit) that makes the photo disc exactly `sphere` px wide. */
export function compactZoom(sphere: number): number {
  return sphere / 2 / COMPACT_SPHERE_RADIUS;
}

/** A tiny canvas gets the real device ratio (up to 2) so the photo stays crisp; the cost is negligible at this size. */
export function compactPixelRatio(deviceRatio: number): number {
  return Number.isFinite(deviceRatio) ? Math.min(2, Math.max(1, deviceRatio)) : 1;
}
