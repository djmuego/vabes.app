import type { GardenStyle } from '../layout/garden';

// Local, self-declared presentation preference; not account age verification.
export type FarmAudience = 'unknown' | 'under20' | '20plus';
export const FARM_AUDIENCE_KEY = 'vabes.hub.farm-audience.v1';
const listeners = new Set<() => void>();
let current: FarmAudience | undefined;

export function normalizeFarmAudience(value: unknown): FarmAudience {
  return value === 'under20' || value === '20plus' ? value : 'unknown';
}

export function farmAudienceFromAge(age: unknown): FarmAudience {
  if (typeof age !== 'number' || !Number.isInteger(age) || age < 0 || age > 120) return 'unknown';
  return age < 20 ? 'under20' : '20plus';
}

export function resolveGardenStyle(style: GardenStyle, audience: FarmAudience): GardenStyle {
  return style === 'hemp' && audience !== '20plus' ? 'sunflower' : style;
}

export function isGardenStyleVisible(style: GardenStyle, audience: FarmAudience): boolean {
  return style !== 'hemp' || audience === '20plus';
}

function read(): FarmAudience {
  try {
    const value: unknown = JSON.parse(window.localStorage.getItem(FARM_AUDIENCE_KEY) ?? 'null');
    if (!value || typeof value !== 'object' || !('version' in value) || value.version !== 1 || !('band' in value)) return 'unknown';
    return normalizeFarmAudience(value.band);
  } catch { return 'unknown'; }
}

export function getFarmAudience(): FarmAudience {
  return current ??= read();
}

function apply(band: FarmAudience) {
  if (band === current) return;
  current = band;
  for (const listener of listeners) listener();
}

export function setFarmAudience(value: FarmAudience): void {
  const band = normalizeFarmAudience(value);
  try {
    window.localStorage.setItem(FARM_AUDIENCE_KEY, JSON.stringify({ version: 1, band }));
  } catch {
    // Continue within this session when local storage is unavailable.
  }
  apply(band);
}

export function subscribeFarmAudience(listener: () => void): () => void {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

if (typeof window !== 'undefined') window.addEventListener('storage', event => {
  if (event.key === FARM_AUDIENCE_KEY || event.key === null) apply(read());
});
