import { afterEach, expect, it, vi } from 'vitest';
import { useLoader } from '@react-three/fiber';
import { TextureLoader } from 'three';
import { ImageCore } from './ImageCore';
import { createHybridMotion } from './hybrid-motion';
import sphereUrl from './assets/core-reference-direct.webp';

const run = vi.hoisted(() => ({ canvas: new EventTarget(), effects: [] as (() => void | (() => void))[], cleanups: [] as (() => void)[], textures: [] as import('three').Texture[], suspensions: 0 }));
vi.mock('@react-three/fiber', async original => ({
  ...await original<typeof import('@react-three/fiber')>(),
  useThree: (select: (state: unknown) => unknown) => select({ gl: { domElement: run.canvas } }),
  useFrame: vi.fn(),
}));
vi.mock('three', async original => {
  const actual = await original<typeof import('three')>();
  return { ...actual, TextureLoader: class {
    load(_url: string, loaded: (texture: import('three').Texture) => void) {
      const texture = new actual.Texture(); vi.spyOn(texture, 'dispose');
      run.textures.push(texture); loaded(texture);
    }
  } };
});
vi.mock('react', async original => ({ ...await original<typeof import('react')>(), useRef: () => ({ current: null }), useEffect: (effect: () => void | (() => void)) => run.effects.push(effect) }));

afterEach(() => {
  run.cleanups.reverse().forEach(off => off());
  useLoader.clear(TextureLoader, sphereUrl);
  run.effects = []; run.cleanups = []; run.textures = []; run.suspensions = 0; vi.restoreAllMocks();
});
async function render() {
  const draw = () => ImageCore({ motion: { current: createHybridMotion() } });
  run.effects = [];
  try { draw(); } catch (pending) {
    if (!(pending instanceof Promise)) throw pending;
    ++run.suspensions;
    await pending; run.effects = []; draw();
  }
  return [...run.effects];
}
function commit(setups: typeof run.effects) {
  const off = setups.map(effect => effect()).filter((cleanup): cleanup is () => void => typeof cleanup === 'function');
  run.cleanups.push(...off);
  return off;
}
it('notifies the frame driver after the texture commits, including a reduced-motion cold load', async () => {
  const setups = await render(), ready = vi.fn();
  run.canvas.addEventListener('luna-scene-ready', ready);
  try { commit(setups); expect(ready).not.toHaveBeenCalled(); await Promise.resolve(); expect(ready).toHaveBeenCalledTimes(1); }
  finally { run.canvas.removeEventListener('luna-scene-ready', ready); }
});
it('cancels readiness after unmount without invalidating an asset shared with other consumers', async () => {
  const setups = await render(), texture = run.textures[0];
  const ready = vi.fn(); run.canvas.addEventListener('luna-scene-ready', ready);
  try {
    commit(setups).forEach(cleanup => cleanup()); await Promise.resolve();
    expect(ready).not.toHaveBeenCalled(); expect(texture.dispose).not.toHaveBeenCalled();
    await render(); expect(run.textures).toEqual([texture]);
  } finally { run.canvas.removeEventListener('luna-scene-ready', ready); }
});
it('StrictMode setup/cleanup/setup plus five rerenders keeps the same real useLoader cache entry', async () => {
  const setups = await render(), texture = run.textures[0], ready = vi.fn();
  run.canvas.addEventListener('luna-scene-ready', ready);
  try {
    commit(setups).forEach(cleanup => cleanup());
    let off = commit(setups), previous = texture;
    await Promise.resolve();
    expect(ready).toHaveBeenCalledTimes(1);
    for (let index = 0; index < 5; index++) {
      const next = await render(), current = run.textures.at(-1)!;
      if (current !== previous) { off.forEach(cleanup => cleanup()); off = commit(next); previous = current; }
    }
    expect(run.textures).toEqual([texture]);
    expect(run.suspensions).toBe(1);
    expect(texture.dispose).not.toHaveBeenCalled();
  } finally { run.canvas.removeEventListener('luna-scene-ready', ready); }
});
