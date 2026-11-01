import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import vm from 'node:vm';

const layoutSource = await readFile(new URL('./home-layout.js', import.meta.url), 'utf8');
const shipSource = await readFile(new URL('./home-ship-model.js', import.meta.url), 'utf8');

function loadLayout() {
  const values = new Map();
  const events = [];
  class EventStub {
    constructor(type, init = {}) { this.type = type; this.detail = init.detail; }
  }
  const context = vm.createContext({
    localStorage: {
      getItem: (key) => values.get(key) ?? null,
      setItem: (key, value) => values.set(key, value),
    },
    CustomEvent: EventStub,
    document: { dispatchEvent: (event) => events.push(event) },
  });
  vm.runInContext(shipSource, context);
  vm.runInContext(layoutSource, context);
  return { api: context.VabesHomeLayout, values, events };
}

test('setScale clamps heroes and other cards to their supported ranges and persists changes', () => {
  const { api, values, events } = loadLayout();
  assert.deepEqual({ ...api.setScale('hero:01-vabes', 2) }, {
    id: 'hero:01-vabes', scale: 1.45, persisted: true,
  });
  assert.deepEqual({ ...api.setScale('project:alpha', 2) }, {
    id: 'project:alpha', scale: 1.6, persisted: true,
  });
  assert.equal(api.setScale('provider:beta', 0).scale, 0.5);
  const saved = JSON.parse(values.get(api.storageKey));
  assert.equal(saved.nodes['hero:01-vabes'].scale, 1.45);
  assert.equal(saved.nodes['project:alpha'].scale, 1.6);
  assert.equal(events.at(-1).type, 'vabes-home-layout');
  assert.equal(events.at(-1).detail.id, 'provider:beta');
});

test('stored hero scale resizes a seated pilot while keeping the feet anchor fixed', () => {
  const { api } = loadLayout();
  api.changeFleet({
    main: 'original',
    extras: [{ id: 'ship:test', variant: '04-honeycomb', pilot: 'hero:01-vabes' }],
  });
  api.setScale('hero:01-vabes', 0.5);
  const small = api.seatedPose('hero:01-vabes', { x: 0, y: 0, size: 50 }, 900, 600);
  api.setScale('hero:01-vabes', 1.4);
  const large = api.seatedPose('hero:01-vabes', { x: 0, y: 0, size: 50 }, 900, 600);
  assert.ok(large.size > small.size);
  assert.ok(Math.abs((large.y + large.size * 0.33) - (small.y + small.size * 0.33)) < 1e-9);
});
