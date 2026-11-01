import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import vm from 'node:vm';

const layoutSource = await readFile(new URL('./home-layout.js', import.meta.url), 'utf8');
const shipSource = await readFile(new URL('./home-ship-model.js', import.meta.url), 'utf8');

function loadLayout(storage = new Map()) {
  const context = vm.createContext({
    localStorage: {
      getItem: (key) => storage.get(key) ?? null,
      setItem: (key, value) => storage.set(key, value),
    },
  });
  vm.runInContext(shipSource, context);
  vm.runInContext(layoutSource, context);
  return { api: context.VabesHomeLayout, context, storage };
}

test('two geometry edits undo and redo in order, and a new edit discards redo history', () => {
  const { api } = loadLayout();
  api.setScale('project:alpha', 1.2);
  api.setScale('provider:beta', 1.3);
  assert.equal(api.canUndo(), true);
  assert.equal(api.undo(), true);
  assert.equal(api.get('provider:beta').scale, undefined);
  assert.equal(api.get('project:alpha').scale, 1.2);
  assert.equal(api.canRedo(), true);
  assert.equal(api.redo(), true);
  assert.equal(api.get('provider:beta').scale, 1.3);
  assert.equal(api.undo(), true);
  api.setScale('lane:7', 1.4);
  assert.equal(api.canRedo(), false);
});

test('undo and redo restore grouped nodes together with main and extra ship crews', () => {
  const initial = {
    nodes: { 'project:alpha': { x: .2, y: .3, scale: 1.1 } },
    groups: [{ id: 'group:alpha', title: 'Alpha', members: ['project:alpha'], collapsed: true }],
    lanes: [4],
    ships: {
      main: '04-honeycomb',
      mainSeats: ['hero:01-vabes', null, null, null],
      extras: [],
    },
  };
  const { api } = loadLayout(new Map([['vabes.home.layout.v1', JSON.stringify(initial)]]));
  api.changeFleet({
    ...api.fleet,
    extras: [{ id: 'ship:crew', variant: '03-compact', pilot: 'hero:02-bid', seats: [] }],
  });
  assert.equal(api.fleet.extras.length, 1);
  assert.equal(api.undo(), true);
  assert.equal(api.fleet.extras.length, 0);
  assert.equal(api.fleet.mainSeats[0], 'hero:01-vabes');
  assert.equal(api.groups[0].id, 'group:alpha');
  assert.equal(api.groups[0].collapsed, true);
  assert.equal(api.redo(), true);
  assert.equal(api.fleet.extras[0].pilot, 'hero:02-bid');
  assert.equal(api.groups[0].members[0], 'project:alpha');
});

test('history survives reload and identical persists do not add history', () => {
  const storage = new Map();
  const first = loadLayout(storage).api;
  first.setScale('project:alpha', 1.25);
  const reloaded = loadLayout(storage).api;
  assert.equal(reloaded.canUndo(), true);
  assert.equal(reloaded.undo(), true);
  assert.equal(reloaded.get('project:alpha').scale, undefined);
  const clean = loadLayout().api;
  clean.changeFleet(clean.fleet);
  assert.equal(clean.canUndo(), false);
});

test('rapid scale changes for one object coalesce into one history step', () => {
  const { api } = loadLayout();
  api.setScale('project:alpha', 1.1);
  api.setScale('project:alpha', 1.25);
  assert.equal(api.get('project:alpha').scale, 1.25);
  assert.equal(api.undo(), true);
  assert.equal(api.get('project:alpha').scale, undefined);
  assert.equal(api.canUndo(), false);
  assert.equal(api.redo(), true);
  assert.equal(api.get('project:alpha').scale, 1.25);
});


test('scene undo restores persisted visual links and bend points silently', () => {
  const connections = { 'project:alpha': { target: { kind: 'sphere' }, waypoints: [{ id: 'one', x: .2, y: .6 }] } };
  const storage = new Map([['vabes.home.layout.v1', JSON.stringify({ nodes: {}, groups: [], ships: {}, connections })]]);
  const { api, context } = loadLayout(storage);
  let restored;
  context.VabesHomeConnections = { restore: (snapshot, options) => { restored = { snapshot, options }; } };
  api.setScale('project:alpha', 1.2);
  assert.equal(api.undo(), true);
  assert.deepEqual(JSON.parse(JSON.stringify(restored)), { snapshot: connections, options: { silent: true } });
});
