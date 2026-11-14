import { CITY_AMENITY_IDS, type CityAmenityId, type CityAmenityPreferences } from '../layout/cityAmenities';

const KEY = 'vabes.hub.amenities.v1';
const listeners = new Set<() => void>();
let snapshot: CityAmenityPreferences | undefined;

export function normalizeCityAmenityPreferences(value: unknown): CityAmenityPreferences {
  if (!value || typeof value !== 'object' || !('version' in value) || value.version !== 1 || !('items' in value) || !value.items || typeof value.items !== 'object') return {};
  const result: CityAmenityPreferences = {};
  for (const id of CITY_AMENITY_IDS) {
    const item = (value.items as Record<string, unknown>)[id];
    if (!item || typeof item !== 'object') continue;
    const hidden = 'hidden' in item && item.hidden === true;
    const point = 'at' in item ? item.at : null;
    const at = point && typeof point === 'object' && 'x' in point && 'y' in point &&
      typeof point.x === 'number' && typeof point.y === 'number' && Number.isFinite(point.x) && Number.isFinite(point.y) &&
      Math.abs(point.x) <= 50_000 && Math.abs(point.y) <= 50_000
      ? { x: Math.round(point.x), y: Math.round(point.y) } : undefined;
    if (hidden || at) result[id] = { hidden, ...(at ? { at } : {}) };
  }
  return result;
}

export function getCityAmenityPreferences(): CityAmenityPreferences {
  if (snapshot) return snapshot;
  try { snapshot = normalizeCityAmenityPreferences(JSON.parse(window.localStorage.getItem(KEY) ?? 'null')); }
  catch { snapshot = {}; }
  return snapshot;
}

export function setCityAmenityPreference(id: CityAmenityId, patch: { hidden?: boolean; at?: { x: number; y: number } }): void {
  const current = getCityAmenityPreferences();
  snapshot = normalizeCityAmenityPreferences({ version: 1, items: { ...current, [id]: { ...current[id], ...patch } } });
  try { window.localStorage.setItem(KEY, JSON.stringify({ version: 1, items: snapshot })); }
  catch { /* Keep the edit available for this session when storage is unavailable. */ }
  for (const listener of listeners) listener();
}

export function resetCityAmenityPreference(id: CityAmenityId): void {
  const { [id]: _removed, ...rest } = getCityAmenityPreferences();
  snapshot = rest;
  try { window.localStorage.setItem(KEY, JSON.stringify({ version: 1, items: snapshot })); }
  catch { /* The current session still receives the reset. */ }
  for (const listener of listeners) listener();
}

export function subscribeCityAmenities(listener: () => void): () => void {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

if (typeof window !== 'undefined') window.addEventListener('storage', ({ key }) => {
  if (key !== null && key !== KEY) return;
  snapshot = undefined;
  for (const listener of listeners) listener();
});
