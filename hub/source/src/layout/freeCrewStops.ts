import type { XY } from './galaxyLayout';
import { onStreet, type StreetBlock } from './groundStreets.ts';

/** Removing every amenity leaves a dispersed public square, never a shared destination at its centre. */
export function freeCrewStops(preferred: readonly XY[], plaza: XY, actorIndex: number, blocks: readonly StreetBlock[], occupied: readonly XY[]): XY[] {
  const grid = [104, 210, 316, 422].flatMap(dy => [-288, -192, -96, 0, 96, 192, 288].map(dx => ({ x:plaza.x+dx, y:plaza.y+dy })));
  const offset = ((Math.trunc(actorIndex) % grid.length) + grid.length) % grid.length;
  const rotated = [...grid.slice(offset), ...grid.slice(0,offset)];
  // The narrow strip below the plaza can be occupied by districts and their work bays.
  const wings = [-180, -76, 28, 132, 236, 340, 444].flatMap(dy =>
    [-576, -480, -384, -288, 288, 384, 480, 576].map(dx => ({ x: plaza.x + dx, y: plaza.y + dy })),
  );
  const candidates = preferred.length ? preferred : [...rotated, ...wings];
  return candidates.filter(point => onStreet(point, blocks) && occupied.every(other => Math.hypot(point.x-other.x,point.y-other.y) >= 88));
}
