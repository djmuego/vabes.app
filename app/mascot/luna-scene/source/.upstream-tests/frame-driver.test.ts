import { describe, expect, it } from 'vitest';
import { startFrameDriver, type FrameHost } from './frame-driver';

function harness() {
  let time = 0, visible = true, active = true, id = 0;
  const pending = new Map<number, (time: number) => void>(), listeners = new Set<() => void>();
  const host: FrameHost & { active(): boolean } = {
    now: () => time, visible: () => visible,
    active: () => active,
    request: callback => { pending.set(++id, callback); return id; },
    cancel: handle => { pending.delete(handle); },
    subscribe: callback => { listeners.add(callback); return () => { listeners.delete(callback); }; },
  };
  return { host, pending, listeners,
    tick(now: number) { time = now; const callbacks = [...pending.values()]; pending.clear(); callbacks.forEach(callback => callback(now)); },
    visibility(value: boolean) { visible = value; listeners.forEach(callback => callback()); },
    focus(value: boolean) { active = value; listeners.forEach(callback => callback()); },
  };
}

describe('scene render lifecycle', () => {
  it('defers the first static draw until the scene is committed, then remains idle', () => {
    const h = harness(), frames: number[] = [];
    const stop = startFrameDriver(h.host, { low: false, reduced: true }, delta => frames.push(delta));
    expect(frames).toEqual([]);
    h.tick(16); h.tick(1000);
    expect(frames).toEqual([0]);
    expect(h.pending.size).toBe(0);
    stop();
  });
  it('cancels a queued draw in the background and resumes without a time jump', () => {
    const h = harness(), frames: number[] = [];
    const stop = startFrameDriver(h.host, { low: false, reduced: false }, delta => frames.push(delta));
    h.visibility(false); h.tick(10000);
    expect(frames).toEqual([]);
    expect(h.pending.size).toBe(0);
    h.visibility(true); h.tick(10016); h.tick(10034);
    expect(frames).toEqual([0, 18]);
    h.visibility(false); h.tick(20000);
    expect(frames).toHaveLength(2);
    stop();
  });
  it.each([{ low: false, interval: 17 }, { low: true, interval: 34 }])('caps the draw rate with low=$low', ({ low, interval }) => {
    const h = harness(), frames: number[] = [];
    const stop = startFrameDriver(h.host, { low, reduced: false }, delta => frames.push(delta));
    h.tick(0); h.tick(interval - 1);
    expect(frames).toEqual([0]);
    h.tick(interval);
    expect(frames).toEqual([0, interval]);
    h.tick(1000);
    expect(frames.at(-1)).toBe(50);
    stop();
  });
  it('unsubscribes and cancels pending work when the scene is replaced', () => {
    const h = harness(), frames: number[] = [];
    const stop = startFrameDriver(h.host, { low: false, reduced: false }, delta => frames.push(delta));
    stop(); h.tick(100); h.visibility(false); h.visibility(true); h.tick(200);
    expect(frames).toEqual([]);
    expect(h.pending.size).toBe(0);
    expect(h.listeners.size).toBe(0);
  });
  it('draws zero frames on an unfocused mount or update, then starts when foregrounded', () => {
    const h = harness(), frames: number[] = [];
    h.focus(false);
    const stop = startFrameDriver(h.host, { low: false, reduced: false }, delta => frames.push(delta));
    h.tick(0); h.tick(1000);
    expect(frames).toEqual([]);
    h.focus(true); h.tick(1016); h.tick(1034);
    expect(frames).toEqual([0, 18]);
    h.focus(false); h.tick(2000);
    expect(frames).toEqual([0, 18]);
    expect(h.pending.size).toBe(0);
    stop();
  });
});

describe('review H2 (21.10): focus changes the rate, not whether the sphere lives', () => {
  it('keeps drawing in a visible window that loses focus, at the 30 fps cap, and returns to 60 on focus', () => {
    const h = harness(), frames: number[] = [];
    let focused = true;
    // the policy is a live getter, as SceneStage builds it: focus is read at every frame
    const stop = startFrameDriver(h.host, { get low() { return !focused; }, reduced: false }, delta => frames.push(delta));
    h.tick(0); h.tick(17);
    expect(frames).toEqual([0, 17]); // 60 fps while focused
    focused = false; h.listeners.forEach(callback => callback()); // blur event: the host stays active, only the cap changes
    h.tick(1000); const before = frames.length;
    h.tick(1017); expect(frames).toHaveLength(before); // 17 ms later: capped at 30 fps
    h.tick(1034); expect(frames).toHaveLength(before + 1); // 34 ms: due
    focused = true; h.listeners.forEach(callback => callback()); h.tick(1100); h.tick(1117);
    expect(frames.at(-1)).toBe(17); // back to the full rate
    stop();
  });
});
