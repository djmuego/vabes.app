import { isBuildingStyle, type BuildingStyle } from '../layout/construction';

const PREFIX = 'vabes.hub.building-style.v1.';
const session = new Map<string, BuildingStyle | null>();
const listeners = new Set<() => void>();

function storageKey(projectId: string): string {
  return PREFIX + encodeURIComponent(projectId);
}

export function readBuildingStyle(projectId: string): BuildingStyle | null {
  const key = storageKey(projectId);
  const cached = session.get(key);
  if (cached !== undefined) return cached;
  try {
    const stored = window.localStorage.getItem(key);
    const style = stored && isBuildingStyle(stored) ? stored : null;
    session.set(key, style);
    return style;
  } catch {
    return null;
  }
}

export function writeBuildingStyle(projectId: string, style: BuildingStyle | null): void {
  const key = storageKey(projectId);
  session.set(key, style);
  try {
    if (style === null) window.localStorage.removeItem(key);
    else window.localStorage.setItem(key, style);
  } catch {
    // Keep the chosen style for this session if storage is unavailable.
  }
  for (const listener of listeners) listener();
}

export function subscribeBuildingStyles(listener: () => void): () => void {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

if (typeof window !== 'undefined') {
  window.addEventListener('storage', ({ key }) => {
    if (key === null) session.clear();
    else if (key.startsWith(PREFIX)) session.delete(key);
    else return;
    for (const listener of listeners) listener();
  });
}
