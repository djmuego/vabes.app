export type CitySkin = 'construction' | 'garden';

const STORAGE_KEY = 'vabes.hub.city-skin.v1';
const listeners = new Set<() => void>();
let current: CitySkin | undefined;

function readCitySkin(): CitySkin {
  try {
    return window.localStorage.getItem(STORAGE_KEY) === 'garden' ? 'garden' : 'construction';
  } catch {
    return 'construction';
  }
}

export function getCitySkin(): CitySkin {
  return current ??= readCitySkin();
}

function applyCitySkin(skin: CitySkin) {
  if (skin === getCitySkin()) return;
  current = skin;
  for (const listener of listeners) listener();
}

export function setCitySkin(skin: CitySkin) {
  getCitySkin();
  try {
    window.localStorage.setItem(STORAGE_KEY, skin);
  } catch {
    // Keep the selected skin for this session when storage is unavailable.
  }
  applyCitySkin(skin);
}

export function subscribeCitySkin(listener: () => void): () => void {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

if (typeof window !== 'undefined') {
  window.addEventListener('storage', event => {
    if (event.key === STORAGE_KEY || event.key === null) {
      applyCitySkin(readCitySkin());
    }
  });
}
