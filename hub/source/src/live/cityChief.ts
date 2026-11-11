export const CITY_CHIEFS = [
  { id:'01-vabes', name:'Vabes' }, { id:'03-ada', name:'Ada' }, { id:'02-bid', name:'Bik' },
  { id:'05-evi', name:'Evi' }, { id:'06-sofa', name:'Sofa' }, { id:'04-ori', name:'Ori' },
  { id:'09-adam', name:'Adam' }, { id:'07-pip', name:'Pip' }, { id:'08-patch', name:'Patch' },
] as const;
export type CityChief = typeof CITY_CHIEFS[number]['id'];
const KEY = 'vabes.hub.city-chief.v1', BOARD = 'vabes.mascot.main.v1';
const listeners = new Set<() => void>();
let session: CityChief | undefined;
const known = (id: unknown): id is CityChief => CITY_CHIEFS.some(hero => hero.id === id);

export function getCityChief(): CityChief {
  if (session) return session;
  try {
    const selected = window.localStorage.getItem(KEY);
    if (known(selected)) return selected;
    const saved: unknown = JSON.parse(window.localStorage.getItem(BOARD) || 'null')?.heroId;
    if (known(saved)) return saved;
  } catch {}
  return '01-vabes';
}
export function setCityChief(id: unknown) {
  if (!known(id)) return;
  session = id;
  try { window.localStorage.setItem(KEY,id); } catch {}
  for (const listener of listeners) listener();
}
export function subscribeCityChief(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}
if (typeof window !== 'undefined') window.addEventListener('storage', event => {
  if (event.key !== KEY && event.key !== BOARD && event.key !== null) return;
  session = undefined;
  for (const listener of listeners) listener();
});
