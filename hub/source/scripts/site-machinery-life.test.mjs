import test from 'node:test';
import assert from 'node:assert/strict';
import { siteMachineIdentity, siteMachineMotion } from '../src/components/nodes/siteMachineryMotion.ts';
import { observeSiteMachineryAvailability } from '../src/components/nodes/siteMachineryAvailability.ts';

test('ambient equipment only runs during confirmed work; activity effects take priority', () => {
  for (const garden of [false, true]) {
    assert.equal(siteMachineMotion(garden), 'rest');
    assert.equal(siteMachineMotion(garden, undefined, false), 'rest');
    assert.equal(siteMachineMotion(garden, undefined, true), 'service');
    assert.equal(siteMachineMotion(garden, 'complete', true), 'rest');
    assert.equal(siteMachineMotion(garden, 'scan', true), 'scan');
  }
  assert.equal(siteMachineMotion(false, 'delivery', true), 'lift');
  assert.equal(siteMachineMotion(false, 'repair', true), 'drill');
  assert.equal(siteMachineMotion(true, 'watering', true), 'water');
  assert.equal(siteMachineMotion(true, 'feeding', true), 'plant');
  assert.equal(siteMachineMotion(true, 'pruning', true), 'trim');
  assert.equal(siteMachineMotion(true, 'delivery', true), 'rest');
});

test('site service cadence is deterministic, restrained and staggered', () => {
  const ids = ['pulsatoria', 'luna', 'webmoon', 'vabes', 'redhub'];
  const identities = ids.map(siteMachineIdentity);
  assert.deepEqual(identities, ids.map(siteMachineIdentity));
  assert.ok(new Set(identities.map(x => x.serviceDelay)).size >= 4);
  assert.ok(new Set(identities.map(x => x.serviceDuration)).size >= 3);
  for (const value of identities) {
    assert.ok(value.serviceDuration >= 16 && value.serviceDuration <= 22);
    assert.ok(value.serviceDelay <= 0 && value.serviceDelay > -value.serviceDuration);
  }
});

function fixture({ observerAvailable = true } = {}) {
  const host = {};
  const docListeners = new Map();
  const mediaListeners = new Map();
  let mutationCallback, intersectionCallback;
  let mutationsDisconnected = false, intersectionsDisconnected = false;
  const doc = {
    hidden: false, documentElement: { dataset: {} },
    addEventListener: (name, callback) => docListeners.set(name, callback),
    removeEventListener: name => docListeners.delete(name),
  };
  const media = {
    matches: false,
    addEventListener: (name, callback) => mediaListeners.set(name, callback),
    removeEventListener: name => mediaListeners.delete(name),
  };
  class Mutation {
    constructor(callback) { mutationCallback = callback; }
    observe(target, options) {
      assert.equal(target, doc.documentElement);
      assert.deepEqual(options.attributeFilter, ['data-hub-animation']);
    }
    disconnect() { mutationsDisconnected = true; }
  }
  class Intersection {
    constructor(callback) { intersectionCallback = callback; }
    observe(target) { assert.equal(target, host); }
    disconnect() { intersectionsDisconnected = true; }
  }
  const states = [];
  const dispose = observeSiteMachineryAvailability(host, value => states.push(value), {
    document: doc, media, Mutation, Intersection: observerAvailable ? Intersection : null,
  });
  return {
    states, dispose,
    intersect: value => intersectionCallback?.([{ target: host, isIntersecting: value }]),
    hide: value => { doc.hidden = value; docListeners.get('visibilitychange')?.(); },
    reduce: value => { media.matches = value; mediaListeners.get('change')?.(); },
    animation: value => { doc.documentElement.dataset.hubAnimation = value; mutationCallback(); },
    disposed: () => mutationsDisconnected && (!observerAvailable || intersectionsDisconnected) && !docListeners.size && !mediaListeners.size,
  };
}

test('offscreen, document visibility and animation settings independently gate equipment', () => {
  const f = fixture();
  assert.deepEqual(f.states, [false]);
  f.intersect(true);
  f.intersect(true);
  assert.deepEqual(f.states, [false, true]);
  f.hide(true);
  f.intersect(false);
  f.hide(false);
  assert.equal(f.states.at(-1), false);
  f.intersect(true);
  assert.equal(f.states.at(-1), true);
  f.reduce(true);
  f.animation('off');
  f.reduce(false);
  assert.equal(f.states.at(-1), false);
  f.animation('on');
  assert.equal(f.states.at(-1), true);
  f.dispose();
  assert.equal(f.disposed(), true);
  const count = f.states.length;
  f.intersect(false); f.animation('off'); f.hide(true); f.reduce(true);
  assert.equal(f.states.length, count);
});

test('without IntersectionObserver, hidden/reduced/off switches still stop equipment', () => {
  const f = fixture({ observerAvailable: false });
  assert.deepEqual(f.states, [true]);
  f.hide(true); f.hide(false);
  f.reduce(true); f.reduce(false);
  f.animation('off'); f.animation('on');
  assert.deepEqual(f.states, [true, false, true, false, true, false, true]);
  f.dispose();
  assert.equal(f.disposed(), true);
});
