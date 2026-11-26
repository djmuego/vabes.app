import type { ActionId } from '../components/groundCrewMotion.ts';
import type { XY } from '../layout/galaxyLayout.ts';
import type { CityStyle } from './cityDialogue.ts';

export type RestorativeScene = Readonly<{ kind: 'gift' | 'garden'; action: ActionId; cooldown: number }>;

/** Cosmetic scenes only: no model tokens, purchases, or project work are recorded. */
export function cityIdleVignette(input: {
  now: number; nextAt: number; ordinal: number; live: boolean; workOnly: boolean;
  style: CityStyle; quiet: boolean; giftReady: boolean; gardenReady: boolean;
}): RestorativeScene | null {
  if (!input.live || input.workOnly || input.now < input.nextAt) return null;
  const gift = input.giftReady && input.style !== 'professional';
  const garden = input.gardenReady;
  const chooseGift = input.ordinal % 2 === 0;
  if (gift && (chooseGift || !garden)) return { kind: 'gift', action: 'shareGingerbread', cooldown: input.quiet ? 70 : 42 };
  if (garden) {
    const actions: ActionId[] = ['waterPlant', 'prunePlant', 'fertilizePlant'];
    return { kind: 'garden', action: actions[Math.floor(input.ordinal / 2) % actions.length], cooldown: input.quiet ? 80 : 48 };
  }
  return gift ? { kind: 'gift', action: 'shareGingerbread', cooldown: input.quiet ? 70 : 42 } : null;
}

type GlanceCompanion = Readonly<{ at: XY; assignment: string | null; job: { mode: string; action: ActionId | null } | null }>;

const canGlance = ({ assignment, job }: GlanceCompanion) => !assignment && (!job || (job.mode === 'patrol' && !job.action));

/** A small head tilt toward the nearest idle or freely walking neighbor. */
export function idleCompanionTilt(actor: GlanceCompanion, companions: readonly GlanceCompanion[]): number {
  if (!canGlance(actor)) return 0;
  const range = 120;
  let closest = range;
  let tilt = 0;
  for (const companion of companions) {
    if (companion === actor || !canGlance(companion)) continue;
    const dx = companion.at.x - actor.at.x;
    const distance = Math.hypot(dx, companion.at.y - actor.at.y);
    if (distance <= 12 || distance >= closest) continue;
    const direction = Math.max(-1, Math.min(1, dx / 36));
    const strength = Math.min(1, (distance - 12) / 20, (range - distance) / 60);
    closest = distance;
    tilt = direction * strength * 8;
  }
  return tilt;
}

/** Keep idle characters in the public square, away from active work bays. */
export function idleStopClearOfWork(point: XY, lots: readonly { entry: XY; perimeter: readonly XY[] }[], clearance = 150): boolean {
  return lots.every(lot => {
    const corners = lot.perimeter;
    if (corners.length < 3) return Math.hypot(point.x - lot.entry.x, point.y - lot.entry.y) >= clearance;
    const xs = corners.map(p => p.x), ys = corners.map(p => p.y);
    const dx = Math.max(Math.min(...xs) - point.x, 0, point.x - Math.max(...xs));
    const dy = Math.max(Math.min(...ys) - point.y, 0, point.y - Math.max(...ys));
    return Math.hypot(dx, dy) >= clearance;
  });
}
