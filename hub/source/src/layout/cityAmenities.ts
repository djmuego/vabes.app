import type { XY } from './galaxyLayout';
import type { StreetBlock } from './groundStreets';

export const CITY_AMENITY_IDS = ['toilet', 'table', 'water', 'kiosk', 'knowledge', 'club'] as const;
export type CityAmenityId = (typeof CITY_AMENITY_IDS)[number];
export type CityAmenityPreferences = Partial<Record<CityAmenityId, { hidden?: boolean; at?: XY }>>;
export const CITY_AMENITY_LABELS: Record<CityAmenityId, string> = {
  toilet: 'Туалет', table: 'Столик', water: 'Питьевая вода', kiosk: 'Автомат', knowledge: 'Энциклопедия', club: 'Клуб «После сборки»',
};

export type CityAmenity = Readonly<{
  id: CityAmenityId;
  at: XY;
  stop: XY;
}>;

function intersects(a: StreetBlock, b: StreetBlock): boolean {
  return a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
}

function clear(point: XY, blocks: readonly StreetBlock[]): boolean {
  return blocks.every(block => point.x <= block.left || point.x >= block.right || point.y <= block.top || point.y >= block.bottom);
}

function footprint(at: XY): StreetBlock {
  return { left: at.x - 52, right: at.x + 52, top: at.y - 66, bottom: at.y + 24 };
}

/** A crew member can approach the label from below or pass around the props. */
export function cityAmenityBlock(amenity: CityAmenity): StreetBlock {
  const { left, right, top, bottom } = footprint(amenity.at);
  return { left: left - 24, right: right + 24, top: top - 10, bottom: bottom + 9 };
}

const SHELTER_OFFSETS = [-377, -244, 244, 377, 525, 674];
const ROW_OFFSETS = [-51, 45, -99, 97, 153, 213, -155];
const SIDE_OFFSETS = [0, -70, 70, -140, 140, -220, 220, -320, 320];

export function placeCityAmenity(id: CityAmenityId, at: XY, blocks: readonly StreetBlock[], protectedPoints: readonly XY[] = []): CityAmenity | null {
  if (!Number.isFinite(at.x) || !Number.isFinite(at.y) || Math.abs(at.x) > 50_000 || Math.abs(at.y) > 50_000) return null;
  const bounds = footprint(at);
  if (blocks.some(block => intersects(bounds, block))) return null;
  const barrier = cityAmenityBlock({ id, at, stop: at });
  if (protectedPoints.some(point => !clear(point, [barrier]))) return null;
  const stop = [
    { x: at.x, y: at.y + 47 }, { x: at.x + 83, y: at.y + 9 },
    { x: at.x - 83, y: at.y + 9 }, { x: at.x, y: at.y - 85 },
  ].find(point => clear(point, blocks));
  return stop ? { id, at, stop } : null;
}

export function amenityPathClear(points: readonly XY[], blocks: readonly StreetBlock[]): boolean {
  return points.every(point => clear(point, blocks)) && points.slice(1).every((point, index) => {
    const before = points[index];
    return blocks.every(block => Math.max(before.x, point.x) <= block.left || Math.min(before.x, point.x) >= block.right ||
      Math.max(before.y, point.y) <= block.top || Math.min(before.y, point.y) >= block.bottom);
  });
}

export function planCityAmenities(origin: XY, blocks: readonly StreetBlock[], protectedPoints: readonly XY[] = [], preferences: CityAmenityPreferences = {}): CityAmenity[] {
  const planned: CityAmenity[] = [];
  const obstacles = [...blocks];
  const left = blocks.length ? Math.min(...blocks.map(block => block.left)) + 55 : origin.x - 450;
  const right = blocks.length ? Math.max(...blocks.map(block => block.right)) - 55 : origin.x + 450;
  const constrainX = (x: number) => left < right ? Math.max(left, Math.min(right, x)) : x;
  const rows = ROW_OFFSETS.map(offset => origin.y + offset);
  if (blocks.length) rows.push(Math.min(...blocks.map(block => block.top)) - 24, Math.max(...blocks.map(block => block.bottom)) + 66);
  const width = right - left;
  const fallbackColumns = width > 0 ? Array.from({ length: 9 }, (_, i) => left + width * i / 8) : [];

  for (const [index, id] of CITY_AMENITY_IDS.entries()) {
    if (preferences[id]?.hidden) continue;
    const columns = [...new Set([...SIDE_OFFSETS.map(dx => constrainX(origin.x + SHELTER_OFFSETS[index] + dx)), ...fallbackColumns])];
    const preferred = preferences[id]?.at;
    const candidates = [...(preferred ? [preferred] : []), ...rows.flatMap(y => columns.map(x => ({ x, y })))];
    for (const at of candidates) {
      const amenity = placeCityAmenity(id, at, obstacles, [...protectedPoints, ...planned.map(other => other.stop)]);
      if (!amenity) continue;
      const barrier = cityAmenityBlock(amenity);

      planned.push(amenity);
      obstacles.push(barrier);
      break;
    }
  }
  return planned;
}
