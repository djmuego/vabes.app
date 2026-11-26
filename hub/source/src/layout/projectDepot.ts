import type { LaneView } from '../adapter/types';
import type { GroundPath } from '../components/groundCrewMotion';
import type { XY } from './galaxyLayout';
import { routeStreet, type StreetBlock } from './groundStreets.ts';

export type DepotProvider = { label: string; kind: 'codex' | 'cursor' | 'claude' | 'other'; count: number };

export function projectDepotProvider(value: string): Omit<DepotProvider, 'count'> {
  const label = String(value || '').replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, 48);
  if (/^codex(?:\b|$)/i.test(label)) return { label: 'Codex', kind: 'codex' };
  if (/^cursor(?:\b|$)/i.test(label)) return { label: 'Cursor', kind: 'cursor' };
  if (/^claude(?:\b|$)/i.test(label)) return { label: 'Claude Code', kind: 'claude' };
  return { label: label || 'Исполнитель', kind: 'other' };
}

export function projectDepotProviders(projectId: string, laneIds: readonly string[], lanes: readonly Pick<LaneView, 'id' | 'parentId' | 'vendorLabel'>[]): DepotProvider[] {
  const assigned = new Set(laneIds), seen = new Set<string>(), groups = new Map<string, DepotProvider>();
  for (const lane of lanes) {
    if (lane.parentId !== projectId || !assigned.has(lane.id) || seen.has(lane.id)) continue;
    seen.add(lane.id);
    const provider = projectDepotProvider(lane.vendorLabel);
    const prior = groups.get(provider.label);
    if (prior) prior.count++;
    else groups.set(provider.label, { ...provider, count: 1 });
  }
  return [...groups.values()].sort((a, b) => a.label.localeCompare(b.label));
}

/** The cargo label names the observed executor, never an invented code artifact. */
export const projectDepotCargo = (vendorLabel: string) => projectDepotProvider(vendorLabel).label;

export function planDepotJourney(from: XY, goal: XY, depot: XY, blocks: readonly StreetBlock[], memberIndex = 0, memberCount = 1): { road: GroundPath; pickupDistance: number; pickupPause: number } | null {
  const count = Math.max(1, Math.floor(memberCount));
  const index = Math.max(0, Math.min(count - 1, Math.floor(memberIndex)));
  const pickup = { x: depot.x + (index - (count - 1) / 2) * 72, y: depot.y };
  const first = routeStreet(from, pickup, blocks, from.y, pickup.x);
  const second = routeStreet(pickup, goal, blocks, pickup.y, goal.x);
  if (!first || !second) return null;
  return {
    road: { points: [...first.points, ...second.points.slice(1)], lengths: [...first.lengths, ...second.lengths], distance: first.distance + second.distance },
    pickupDistance: first.distance,
    pickupPause: .8,
  };
}

/** Include pickupPause in walkingTime so existing group-arrival synchronization stays valid. */
export function depotJourneyStep(elapsed: number, walkingTime: number, distance: number, pickupDistance?: number, pickupPause = 0) {
  const clamp = (value: number) => Math.min(1, Math.max(0, Number.isFinite(value) ? value : 0));
  const hasPickup = typeof pickupDistance === 'number' && Number.isFinite(pickupDistance) && pickupDistance >= 0;
  const pause = hasPickup ? Math.max(0, Math.min(walkingTime, pickupPause)) : 0;
  const travelTime = Math.max(.001, walkingTime - pause);
  const fraction = hasPickup ? distance > 0 ? clamp(pickupDistance / distance) : 0 : 0;
  const arrivesAt = travelTime * fraction;
  const collecting = hasPickup && pause > 0 && elapsed >= arrivesAt && elapsed < arrivesAt + pause;
  const passed = hasPickup && elapsed >= arrivesAt + pause;
  return {
    progress: elapsed >= walkingTime ? 1 : collecting ? fraction : clamp((elapsed - (passed ? pause : 0)) / travelTime),
    collecting,
    pickupProgress: collecting ? clamp((elapsed - arrivesAt) / pause) : passed ? 1 : 0,
    carrying: passed,
  };
}
