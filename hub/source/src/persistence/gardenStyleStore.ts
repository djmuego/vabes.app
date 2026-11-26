import { isGardenStyle, type GardenStyle } from '../layout/garden';

const PREFIX = 'vabes.hub.garden-style.v1.';
const session = new Map<string, GardenStyle | null>();
const listeners = new Set<() => void>();

function storageKey(projectId: string): string {
  return PREFIX + encodeURIComponent(projectId);
}

export function readGardenStyle(projectId: string): GardenStyle | null {
  const key = storageKey(projectId);
  const cached = session.get(key);
  if (cached !== undefined) return cached;
  try {
    const stored = window.localStorage.getItem(key);
    const style = stored && isGardenStyle(stored) ? stored : null;
    session.set(key, style);
    return style;
  } catch {
    return null;
  }
}

export function writeGardenStyle(projectId: string, style: GardenStyle | null): void {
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

export function subscribeGardenStyles(listener: () => void): () => void {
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
