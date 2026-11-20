const PREFIX = 'vabes.hub.v0.plaques.';
export const PLAQUE_LIMIT = 48;

function projectPlaqueKey(projectId: string): string {
  return PREFIX + encodeURIComponent(projectId);
}

export function cleanProjectPlaque(value: string): string {
  return value.trim().replace(/\s+/g, ' ').slice(0, PLAQUE_LIMIT).replace(/[\uD800-\uDBFF]$/, '');
}

export function readProjectPlaque(projectId: string): string {
  try {
    return cleanProjectPlaque(window.localStorage.getItem(projectPlaqueKey(projectId)) ?? '');
  } catch {
    return '';
  }
}

export function writeProjectPlaque(projectId: string, value: string): void {
  try {
    const key = projectPlaqueKey(projectId);
    const text = cleanProjectPlaque(value);
    if (text) window.localStorage.setItem(key, text);
    else window.localStorage.removeItem(key);
  } catch {
    // Private or restricted storage falls back to the current UI state.
  }
}
