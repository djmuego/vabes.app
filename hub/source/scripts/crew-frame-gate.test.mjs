import test from 'node:test';
import assert from 'node:assert/strict';
import { createCrewFrameGate } from '../src/live/crewFrameGate.ts';

function fixture({ observerAvailable = true } = {}) {
  let nextId = 0;
  let clock = 100;
  let intersection;
  let observed = false;
  let disconnected = false;
  const frames = new Map();
  const listeners = new Map();
  const host = { isConnected: true };
  const doc = {
    hidden: false,
    addEventListener: (name, callback) => listeners.set(name, callback),
    removeEventListener: (name) => listeners.delete(name),
  };
  const Observer = observerAvailable ? class {
    constructor(callback) { intersection = callback; }
    observe(target) { assert.equal(target, host); observed = true; }
    disconnect() { disconnected = true; }
  } : null;
  const drawn = [];
  const resumed = [];
  const dispose = createCrewFrameGate(host, time => drawn.push(time), time => resumed.push(time), {
    document: doc,
    requestFrame: callback => { const id = ++nextId; frames.set(id, callback); return id; },
    cancelFrame: id => frames.delete(id),
    now: () => clock,
    Observer,
  });
  return {
    doc, host, frames, drawn, resumed, dispose, observed: () => observed, disconnected: () => disconnected,
    advance: time => { clock = time; const [id, callback] = frames.entries().next().value ?? []; assert.ok(callback); frames.delete(id); callback(time); },
    intersect: value => intersection?.([{ target: host, isIntersecting: value }]),
    hide: value => { doc.hidden = value; listeners.get('visibilitychange')?.(); },
    get listenerCount() { return listeners.size; },
  };
}

test('offscreen Hub portal cancels city frames and resumes with a fresh timestamp', () => {
  const f = fixture();
  assert.equal(f.observed(), true);
  assert.deepEqual(f.resumed, [100]);
  assert.equal(f.frames.size, 1);
  f.advance(136);
  assert.deepEqual(f.drawn, [136]);
  assert.equal(f.frames.size, 1);
  f.intersect(false);
  assert.equal(f.frames.size, 0);
  f.intersect(false);
  assert.deepEqual(f.resumed, [100]);
  f.intersect(true);
  assert.deepEqual(f.resumed, [100, 136]);
  assert.equal(f.frames.size, 1);
  f.advance(172);
  assert.deepEqual(f.drawn, [136, 172]);
  f.dispose();
  assert.equal(f.frames.size, 0);
  assert.equal(f.listenerCount, 0);
  assert.equal(f.disconnected(), true);
});

test('hidden document pauses independently of intersection and does not duplicate loops', () => {
  const f = fixture();
  f.intersect(true);
  assert.equal(f.frames.size, 1);
  f.hide(true);
  assert.equal(f.frames.size, 0);
  f.intersect(true);
  assert.equal(f.frames.size, 0);
  f.hide(false);
  assert.equal(f.frames.size, 1);
  f.dispose();
  f.hide(false);
  assert.equal(f.frames.size, 0);
});

test('unsupported IntersectionObserver retains document visibility safety', () => {
  const f = fixture({ observerAvailable: false });
  assert.equal(f.observed(), false);
  assert.equal(f.frames.size, 1);
  f.hide(true);
  assert.equal(f.frames.size, 0);
  f.hide(false);
  assert.equal(f.frames.size, 1);
  f.dispose();
});
