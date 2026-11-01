import { afterEach, beforeEach, expect, it, vi, type Mock } from 'vitest';
import { SceneCore } from './SceneCore';
import { deriveScene } from './scene-state';

const run = vi.hoisted(() => ({ cleanups: [] as (() => void)[], frames: [] as ((state: unknown, delta: number) => void)[], canvas: null as HTMLCanvasElement | null }));
vi.mock('@react-three/fiber', () => ({ useThree: () => ({ gl: { domElement: run.canvas }, viewport: { dpr: 1 } }), useFrame: (frame: (s: unknown, d: number) => void) => run.frames.push(frame), useLoader: vi.fn() }));
vi.mock('react', async original => ({ ...await original<typeof import('react')>(), useRef: (value: unknown) => ({ current: value }), useMemo: (make: () => unknown) => make(), useEffect: (effect: () => void | (() => void)) => { const off = effect(); if (off) run.cleanups.push(off); } }));
let target: EventTarget, rect: Mock<() => typeof bounds>, writes: Mock<(value: string) => void>;
let bounds = { left: 10, top: 20, width: 200, height: 100 };
beforeEach(() => {
  run.cleanups = []; run.frames = []; bounds = { left: 10, top: 20, width: 200, height: 100 };
  target = new EventTarget(); vi.stubGlobal('window', target);
  rect = vi.fn(() => bounds); writes = vi.fn();
  const dataset = Object.defineProperty({}, 'motion', { set: (value: string) => writes(value), configurable: true });
  run.canvas = Object.assign(new EventTarget(), { getBoundingClientRect: rect, dataset }) as unknown as HTMLCanvasElement;
});
afterEach(() => { run.cleanups.reverse().forEach(off => off()); vi.unstubAllGlobals(); });
const view = (privacy = false) => deriveScene({ online: true, micOn: true, capturing: false, privacy, processing: false, inputLevel: 0, outputLevel: 0, tasks: [] });
function mount(active = true, privacy = false, diagnostics = false) { return SceneCore({ view: view(privacy), low: true, reduced: false, variant: 'image', ...{ active, diagnostics } }); }
function move() { target.dispatchEvent(Object.assign(new Event('pointermove'), { clientX: 90, clientY: 60 })); }
it.each([[false, false], [true, true]])('M3: no pointer subscription or layout reads when active=%s / privacy=%s', (active, privacy) => {
  const add = vi.spyOn(target, 'addEventListener');
  mount(active, privacy); move();
  expect(add.mock.calls.filter(([type]) => type === 'pointermove')).toHaveLength(0);
  expect(rect).not.toHaveBeenCalled();
});
it('M3: pointer moves use one cached rectangle; resize refreshes it; cleanup removes listeners', () => {
  mount();
  for (let i = 0; i < 20; i++) move();
  expect(rect).toHaveBeenCalledTimes(1);
  bounds = { ...bounds, width: 300 }; target.dispatchEvent(new Event('resize')); move();
  expect(rect).toHaveBeenCalledTimes(2);
  run.cleanups.splice(0).reverse().forEach(off => off());
  target.dispatchEvent(new Event('resize')); move();
  expect(rect).toHaveBeenCalledTimes(2);
});
it('M3: production frames do not serialize motion into the DOM', () => {
  mount(); run.frames.forEach(frame => frame(null, .016));
  expect(writes).not.toHaveBeenCalled();
});
it('M3: explicitly enabled fixture diagnostics still publish motion', () => {
  mount(true, false, true); run.frames.forEach(frame => frame(null, .016));
  expect(writes).toHaveBeenCalledTimes(1);
});
