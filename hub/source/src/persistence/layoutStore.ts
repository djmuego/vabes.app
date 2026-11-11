/**
 * Visual-only persistence for the preview. Uses only its own localStorage keys and never
 * reads or writes anything under `vabes.home.` (the old Home's state stays untouched).
 * Every access is wrapped: private windows and blocked storage simply fall back to defaults.
 */
import type { XY } from '../layout/galaxyLayout';

export const LAYOUT_KEY = 'vabes.hub.v1.city-layout';
const LEGACY_LAYOUT_KEY = 'vabes.hub.v0.layout';
export const PREFS_KEY = 'vabes.hub.v0.prefs';

export interface SavedLayout {
  v: 1;
  positions: Record<string, XY>;
  pinned: string[];
  hidden: string[];
}

export type Theme = 'light' | 'dark';

/** Per-viewer conveniences. The map/list choice is deliberately not remembered: the preview always opens on the map. */
export interface Prefs {
  theme: Theme;
  legendOpen: boolean;
}

const EMPTY_LAYOUT: SavedLayout = { v: 1, positions: {}, pinned: [], hidden: [] };
const DEFAULT_PREFS: Prefs = { theme: 'light', legendOpen: false };

function assertOwnKey(key: string): void {
  if (key.startsWith('vabes.home.')) throw new Error('refusing to touch legacy Home storage');
}

function readJson(key: string): unknown {
  assertOwnKey(key);
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as unknown) : null;
  } catch {
    return null;
  }
}

function writeJson(key: string, value: unknown): void {
  assertOwnKey(key);
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* storage unavailable: the preview keeps working without persistence */
  }
}

function isFiniteXY(value: unknown): value is XY {
  if (!value || typeof value !== 'object') return false;
  const v = value as Record<string, unknown>;
  return typeof v.x === 'number' && typeof v.y === 'number' && Number.isFinite(v.x) && Number.isFinite(v.y) && Math.abs(v.x) < 1e5 && Math.abs(v.y) < 1e5;
}

function stringList(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((s): s is string => typeof s === 'string' && s.length <= 160).slice(0, 512) : [];
}

export function loadLayout(): SavedLayout {
  const raw = readJson(LAYOUT_KEY);
  if (!raw || typeof raw !== 'object') {
    const legacy = readJson(LEGACY_LAYOUT_KEY);
    const view = legacy && typeof legacy === 'object' ? legacy as Record<string, unknown> : {};
    // Compact-map coordinates do not describe separate buildings or city streets.
    return { ...EMPTY_LAYOUT, positions: {}, pinned: stringList(view.pinned), hidden: stringList(view.hidden) };
  }
  const v = raw as Record<string, unknown>;
  const positions: Record<string, XY> = {};
  if (v.positions && typeof v.positions === 'object') {
    for (const [id, p] of Object.entries(v.positions as Record<string, unknown>).slice(0, 512)) {
      if (isFiniteXY(p)) positions[id] = { x: Math.round(p.x), y: Math.round(p.y) };
    }
  }
  return { v: 1, positions, pinned: stringList(v.pinned), hidden: stringList(v.hidden) };
}

export function saveLayout(layout: SavedLayout): void {
  writeJson(LAYOUT_KEY, layout);
}

export function clearLayout(): void {
  writeJson(LAYOUT_KEY, EMPTY_LAYOUT);
}

export function loadPrefs(): Prefs {
  const raw = readJson(PREFS_KEY);
  if (!raw || typeof raw !== 'object') return { ...DEFAULT_PREFS };
  const v = raw as Record<string, unknown>;
  return {
    theme: v.theme === 'dark' ? 'dark' : 'light',
    legendOpen: v.legendOpen === true,
  };
}

export function savePrefs(prefs: Prefs): void {
  writeJson(PREFS_KEY, prefs);
}
