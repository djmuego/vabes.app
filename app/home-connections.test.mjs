import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import vm from 'node:vm';
import { cardEdgePort as moduleCardEdgePort } from './lib/home-card-edge-port.mjs';
import { documentHullMagnetRect as moduleHullMagnetRect } from './lib/home-hull-magnet.mjs';
import { architectRouteMidClient as moduleArchitectRouteMid } from './lib/home-architect-route-center.mjs';

const source = await readFile(new URL('./home-connections.js', import.meta.url), 'utf8');

test('intentional disconnect survives reload, history restore, and automatic mesh attempts', async () => {
  const { api, storage } = loadApi();
  api.set('architect:main', { kind: 'sphere' });
  api.disconnect('architect:main');
  assert.equal(api.isDisconnected('architect:main'), true);
  assert.equal(api.set('architect:main', { kind: 'sphere' }, { silent: true }).ok, false);
  const saved = storage.get(api.storageKey);
  const reloaded = loadApi(saved).api;
  assert.equal(reloaded.isDisconnected('architect:main'), true);
  const snapshot = reloaded.snapshot();
  reloaded.set('architect:main', { kind: 'sphere' });
  assert.equal(reloaded.isDisconnected('architect:main'), false);
  reloaded.restore(snapshot, { silent: true });
  assert.equal(reloaded.isDisconnected('architect:main'), true);
  const mesh = await readFile(new URL('./home-default-mesh.js', import.meta.url), 'utf8');
  const context = vm.createContext({ VabesHomeConnections: { ...reloaded, applyTemplate: () => {}, layout: () => {} } });
  vm.runInContext(mesh, context);
  context.VabesHomeDefaultMesh.apply({ isConnected: true, querySelectorAll: () => [] });
  assert.equal(reloaded.get('architect:main'), null);
  assert.equal(reloaded.isDisconnected('architect:main'), true);
  reloaded.set('architect:main', { kind: 'sphere' });
  assert.equal(reloaded.get('architect:main').kind, 'architect');
});

function loadApi(saved = null) {
  const storage = new Map(saved ? [['vabes.home.connections.v1', saved]] : []);
  const events = [];
  class EventStub {
    constructor(type, init = {}) { this.type = type; this.detail = init.detail; }
  }
  const context = vm.createContext({
    localStorage: {
      getItem: (key) => storage.get(key) ?? null,
      setItem: (key, value) => storage.set(key, value),
    },
    CustomEvent: EventStub,
    document: { dispatchEvent: (event) => events.push(event) },
  });
  vm.runInContext(source, context);
  return { api: context.VabesHomeConnections, storage, events };
}

test('persists sphere, architect, ship, and card targets with normalized bend points', () => {
  const { api, storage, events } = loadApi();
  assert.equal(api.set('project:alpha', { kind: 'sphere' }).ok, true);
  api.set('provider:beta', { kind: 'architect' });
  api.set('lane:4', { kind: 'ship', shipId: 'ship:craft-1' });
  api.set('project:pipe|alpha', { kind: 'card', cardId: 'provider:other|card' });
  const waypoints = api.setWaypoints('project:pipe|alpha', [{ x: .3, y: .4 }, { id: 'stable', x: 1.2, y: -.2 }]);
  assert.equal(waypoints.ok, true);
  assert.deepEqual(Array.from(api.waypoints('project:pipe|alpha'), ({ x, y }) => ({ x, y })), [{ x: .3, y: .4 }, { x: 1, y: 0 }]);
  const saved = JSON.parse(storage.get(api.storageKey));
  assert.deepEqual(saved['project:alpha'].target, { kind: 'architect' });
  assert.deepEqual(saved['provider:beta'].target, { kind: 'architect' });
  assert.deepEqual(saved['lane:4'].target, { kind: 'ship', shipId: 'ship:craft-1' });
  assert.deepEqual(saved['project:pipe|alpha'].target, { kind: 'card', cardId: 'provider:other|card' });
  assert.equal(saved['project:pipe|alpha'].waypoints.length, 2);
  assert.equal(events.at(-1).type, 'vabes-home-connection');
  assert.equal(events.at(-1).detail.sourceId, 'project:pipe|alpha');
  assert.equal(events.at(-1).detail.waypoints.length, 2);
});

test('loads legacy targets, preserves waypoints across reload, and removes a single bend', () => {
  const initial = JSON.stringify({
    'project:legacy': { kind: 'sphere' },
    'provider:waypoints': { target: { kind: 'card', cardId: 'lane:4' }, waypoints: [{ id: 'bend1', x: .4, y: .7 }] },
    '__proto__': { kind: 'architect' },
    'actor:ignored': { kind: 'sphere' },
    'lane:bad': { target: { kind: 'ship', shipId: 'ship:bad/id' }, waypoints: [] },
  });
  const { api, storage } = loadApi(initial);
  assert.deepEqual({ ...api.get('project:legacy') }, { kind: 'architect' });
  assert.equal(api.getWaypoints('project:legacy').length, 0);
  assert.deepEqual(Array.from(api.waypoints('provider:waypoints'), ({ x, y }) => ({ x, y })), [{ x: .4, y: .7 }]);
  assert.equal(api.get('actor:ignored'), null);
  assert.equal(api.removeWaypoint('provider:waypoints', 'bend1').ok, true);
  const reloadBundle = loadApi(storage.get(api.storageKey));
  const reloaded = reloadBundle.api;
  assert.equal(reloaded.getWaypoints('provider:waypoints').length, 0);
  reloaded.clear('project:legacy');
  assert.equal(reloaded.get('project:legacy'), null);
  reloaded.clear();
  assert.deepEqual(JSON.parse(reloadBundle.storage.get(reloaded.storageKey)), {});
});

test('rejects invalid targets, self-links, and card cycles', () => {
  const { api, storage } = loadApi();
  assert.equal(api.set('actor:01-vabes', { kind: 'sphere' }).ok, false);
  assert.equal(api.set('project:alpha', { kind: 'ship', shipId: '../ship' }).ok, false);
  assert.equal(api.set('project:alpha', { kind: 'network' }).ok, false);
  assert.equal(api.set('project:alpha', { kind: 'card', cardId: 'project:alpha' }).ok, false);
  assert.equal(api.set('project:alpha', { kind: 'card', cardId: 'provider:beta' }).ok, true);
  assert.equal(api.set('provider:beta', { kind: 'card', cardId: 'project:alpha' }).ok, false);
  assert.equal(api.set('hero:06-vabes', { kind: 'agent', heroId: 'hero:07-pip' }).ok, true);
  assert.equal(api.set('ship:main-craft', { kind: 'agent', heroId: 'hero:06-vabes' }).ok, true);
  assert.equal(api.set('architect:main', { kind: 'sphere' }).ok, true);
  assert.equal(api.set('hero:06-vabes', { kind: 'agent', heroId: 'hero:06-vabes' }).ok, false);
  assert.equal(api.get('hero:06-vabes').heroId, 'hero:07-pip');
  assert.equal(storage.has(api.storageKey), true);
});

test('bounds waypoint count and exposes copies for route rendering', () => {
  const { api } = loadApi();
  api.set('project:a', { kind: 'sphere' });
  const input = [{ id: 'bend', x: .25, y: .5 }];
  assert.equal(api.setWaypoints('project:a', input).ok, true);
  input[0].x = .9;
  const returned = api.waypoints('project:a');
  assert.equal(returned[0].x, .25);
  returned[0].x = .8;
  assert.equal(api.getWaypoints('project:a')[0].x, .25);
  assert.equal(api.setWaypoints('project:a', Array.from({ length: 33 }, () => ({ x: .5, y: .5 }))).ok, false);
});



class InteractiveElement {
  constructor(doc, cls = '', box = { left: 0, top: 0, width: 10, height: 10 }) {
    this.ownerDocument = doc;
    this.className = cls;
    this.dataset = {};
    this.style = { cssText: '', setProperty() {} };
    this.children = [];
    this.box = box;
    this.attributes = {};
    this.tagName = cls.includes('route-handle') ? 'PATH' : cls.includes('port') ? 'CIRCLE' : 'DIV';
    this.isConnected = true;
    this.classList = { add: (name) => { if (!this.className.split(/\\s+/).includes(name)) this.className += ' ' + name; }, remove: (name) => { this.className = this.className.split(/\\s+/).filter((item) => item && item !== name).join(' '); } };
  }
  append(...nodes) { for (const node of nodes) node.parentNode = this; this.children.push(...nodes); }
  remove() { this.isConnected = false; if (this.parentNode) this.parentNode.children = this.parentNode.children.filter((node) => node !== this); }
  replaceChildren(...nodes) { for (const node of this.children) node.parentNode = null; this.children = []; this.append(...nodes); }
  setAttribute(key, value) { this.attributes[key] = String(value); if (key === 'class') this.className = String(value); }
  getAttribute(key) { return this.attributes[key] ?? null; }
  addEventListener() {}
  setPointerCapture() {}
  getBoundingClientRect() { return { ...this.box, right: this.box.left + this.box.width, bottom: this.box.top + this.box.height }; }
  matches(selector) { return selector.split(',').some((part) => this.matchesOne(part.trim())); }
  matchesOne(selector) {
    if (selector.includes('.vfh-stage')) return this.className.includes('vfh-stage');
    if (selector.includes('.vfh-waypoint-handle')) return this.className.includes('vfh-waypoint-handle');
    if (selector.includes('.vfh-route-handle')) return this.className.includes('vfh-route-handle');
    if (selector.includes('.vfh-port')) return this.className.includes('vfh-port');
    if (selector.includes('.vfh-node')) return this.className.includes('vfh-node');
    if (selector.includes('.vfh-helper')) return this.className.includes('vfh-helper');
    if (selector.includes('.vfh-map-ship')) return this.className.includes('vfh-map-ship');
    if (selector.includes('.vfh-object-connection-port')) return this.className.split(/\s+/).includes('vfh-object-connection-port');
    if (selector.includes('.vfh-ship-feed')) return this.className.split(/\s+/).includes('vfh-ship-feed');
    if (selector.includes('.vfh-object-connection')) return this.className.split(/\s+/).includes('vfh-object-connection');
    if (selector.includes('[data-owl-sphere]')) return this.dataset.owlSphere !== undefined;
    if (selector.includes('[data-route-source]')) return this.dataset.routeSource !== undefined;
    return false;
  }
  closest(selector) {
    if (this.matches(selector)) return this;
    let parent = this.parentNode;
    while (parent) { if (parent.matches?.(selector)) return parent; parent = parent.parentNode; }
    return null;
  }
  querySelectorAll(selector) {
    const results = [];
    const visit = (node) => { for (const child of node.children || []) { if (child.matches?.(selector)) results.push(child); visit(child); } };
    visit(this);
    return results;
  }
  querySelector(selector) { return this.querySelectorAll(selector)[0] || null; }
}

function loadInteractiveApi() {
  const storage = new Map();
  const handlers = new Map();
  const body = new InteractiveElement(null);
  const head = new InteractiveElement(null);
  let hit = null;
  const doc = {
    hidden: false,
    body,
    head,
    createElement: () => new InteractiveElement(doc),
    createElementNS: (_ns, tag) => new InteractiveElement(doc, tag === 'path' ? 'path' : tag),
    addEventListener: (type, handler) => { if (!handlers.has(type)) handlers.set(type, []); handlers.get(type).push(handler); },
    removeEventListener: () => {},
    dispatchEvent: (event) => { for (const handler of handlers.get(event.type) || []) handler(event); },
    querySelectorAll: (selector) => selector === '.vfh-stage' ? [stage] : stage.querySelectorAll(selector),
    querySelector: (selector) => stage.querySelector(selector),
    elementFromPoint: () => hit,
  };
  body.ownerDocument = doc;
  head.ownerDocument = doc;
  const rootNode = new InteractiveElement(doc, 'vfh-root', { left: 0, top: 0, width: 1200, height: 700 });
  rootNode.dataset.mobile = 'false';
  const stage = new InteractiveElement(doc, 'vfh-stage', { left: 100, top: 50, width: 1000, height: 590 });
  stage.parentNode = rootNode;
  stage.closest = (selector) => selector.includes('.vfh-root') ? rootNode : selector.includes('.vfh-stage') ? stage : null;
  stage.contains = (node) => node === stage || stage.querySelectorAll('*').includes(node) || node.parentNode === stage;
  stage.querySelectorAll = function (selector) {
    if (selector === '[data-route-source]') return this.children.filter((node) => node.dataset.routeSource);
    if (selector === '.vfh-route-handle[data-route-source]') return this.children.filter((node) => node.className.includes('vfh-route-handle'));
    if (selector === '.vfh-port[data-route-source]') return this.children.filter((node) => node.className.includes('vfh-port'));
    if (selector === '.vfh-map-ship[data-ship-id]') return this.children.filter((node) => node.className.includes('vfh-map-ship'));
    if (selector === '.vfh-node[data-flow-node]') return this.children.filter((node) => node.className.includes('vfh-node'));
    return InteractiveElement.prototype.querySelectorAll.call(this, selector);
  };
  stage.querySelector = (selector) => selector === '[data-owl-sphere]' ? sphere : InteractiveElement.prototype.querySelector.call(stage, selector);
  const port = new InteractiveElement(doc, 'vfh-port', { left: 120, top: 160, width: 8, height: 8 });
  port.dataset.routeSource = 'project:alpha|one';
  port.parentNode = stage;
  const edge = new InteractiveElement(doc, 'vfh-route-handle', { left: 120, top: 160, width: 600, height: 300 });
  edge.dataset.routeSource = port.dataset.routeSource;
  edge.parentNode = stage;
  const card = new InteractiveElement(doc, 'vfh-node', { left: 800, top: 200, width: 100, height: 80 });
  card.dataset.flowNode = 'provider:beta';
  card.parentNode = stage;
  const sphere = new InteractiveElement(doc, 'owl-sphere', { left: 500, top: 250, width: 200, height: 200 });
  sphere.dataset.owlSphere = '';
  sphere.parentNode = stage;
  const helper = new InteractiveElement(doc, 'vfh-helper', { left: 260, top: 120, width: 70, height: 90 });
  helper.dataset.helperId = 'hero:06-vabes';
  helper.parentNode = stage;
  const otherHelper = new InteractiveElement(doc, 'vfh-helper', { left: 360, top: 130, width: 60, height: 80 });
  otherHelper.dataset.helperId = 'hero:07-pip';
  otherHelper.parentNode = stage;
  const ship = new InteractiveElement(doc, 'vfh-map-ship', { left: 700, top: 350, width: 120, height: 70 });
  ship.dataset.shipId = 'ship:craft-1';
  ship.parentNode = stage;
  stage.children = [port, edge, card, sphere, helper, otherHelper, ship];
  const context = vm.createContext({
    localStorage: { getItem: (key) => storage.get(key) ?? null, setItem: (key, value) => storage.set(key, value) },
    document: doc,
    CustomEvent: class { constructor(type, init = {}) { this.type = type; this.detail = init.detail; } },
    innerWidth: 1200,
    innerHeight: 800,
  });
  vm.runInContext(source, context);
  const pointer = (type, target, x, y, extras = {}) => {
    const event = { type, target, clientX: x, clientY: y, pointerId: 1, button: 0, preventDefault() {}, stopPropagation() {}, ...extras };
    for (const handler of handlers.get(type) || []) handler(event);
    return event;
  };
  return { api: context.VabesHomeConnections, doc, stage, port, edge, card, sphere, helper, otherHelper, ship, pointer, setHit: (node) => { hit = node; } };
}

test('universal actor connections persist and layout follows a moved source without DOM ownership', () => {
  const ui = loadInteractiveApi();
  assert.equal(ui.api.set('hero:06-vabes', { kind: 'agent', heroId: 'hero:07-pip' }).ok, true);
  assert.equal(ui.api.set('ship:craft-1', { kind: 'sphere' }).ok, true);
  assert.equal(ui.api.layout(ui.stage), true);
  const route = ui.stage.querySelector('.vfh-object-connection');
  const originalPort = ui.stage.querySelectorAll('.vfh-object-connection-port')[0];
  assert.ok(route);
  const before = route.getAttribute('d');
  ui.api.layout(ui.stage);
  assert.strictEqual(ui.stage.querySelectorAll('.vfh-object-connection-port')[0], originalPort, 'unchanged geometry keeps port DOM stable');
  assert.equal(originalPort.getAttribute('r'), '4');
  assert.equal(originalPort.style.fill, '#d7d8c2');
  ui.helper.box.left += 70;
  ui.api.layout(ui.stage);
  const updated = ui.stage.querySelector('.vfh-object-connection');
  assert.notEqual(updated.getAttribute('d'), before, 'route anchor follows the current helper bounds');
  assert.equal(ui.api.get('hero:06-vabes').heroId, 'hero:07-pip');
  assert.ok(ui.stage.querySelectorAll('.vfh-object-connection-port').length >= 3);
  ui.api._destroy();
});

test('a source click selects on pointerup and the next target pointerdown commits before click handlers', () => {
  const ui = loadInteractiveApi();
  ui.api.layout(ui.stage);
  const sourcePort = ui.stage.querySelectorAll('.vfh-object-connection-port').find((port) => port.dataset.routeSource === 'hero:06-vabes');
  assert.ok(sourcePort);
  ui.pointer('pointerdown', sourcePort, 300, 165);
  ui.pointer('pointerup', sourcePort, 300, 165);
  ui.pointer('pointerdown', ui.otherHelper, 385, 170);
  assert.deepEqual({ ...ui.api.get('hero:06-vabes') }, { kind: 'agent', heroId: 'hero:07-pip' });
  ui.pointer('pointerup', ui.otherHelper, 385, 170);
  ui.api._destroy();
});

test('magnetic drag can attach to a nearby card and a line click inserts a movable bend anywhere', () => {
  const ui = loadInteractiveApi();
  ui.pointer('pointerdown', ui.port, 124, 164);
  ui.pointer('pointermove', ui.port, 789, 240);
  ui.setHit(ui.card);
  ui.pointer('pointerup', ui.card, 789, 240);
  assert.equal(ui.api.get('project:alpha|one').kind, 'card');
  assert.equal(ui.api.get('project:alpha|one').cardId, 'provider:beta');

  ui.pointer('click', ui.stage, 10, 10);
  ui.pointer('click', ui.edge, 600, 350);
  const bend = ui.api.waypoints('project:alpha|one')[0];
  assert.ok(bend);
  const stageRect = ui.stage.getBoundingClientRect();
  assert.ok(Math.abs(bend.x - (600 - stageRect.left) / stageRect.width) < 1e-9, 'bend stays on the click, including over the sphere');
  assert.ok(Math.abs(bend.y - (350 - stageRect.top) / stageRect.height) < 1e-9);

  const handle = ui.stage.querySelector('.vfh-waypoint-handle');
  ui.pointer('pointerdown', handle, 600, 350);
  ui.pointer('pointermove', handle, 400, 500);
  ui.pointer('pointerup', handle, 400, 500);
  assert.notEqual(ui.api.waypoints('project:alpha|one')[0].x, bend.x);
  const moved = ui.stage.querySelector('.vfh-waypoint-handle');
  ui.pointer('contextmenu', moved, 0, 0);
  assert.equal(ui.api.waypoints('project:alpha|one').length, 0);
  ui.api._destroy();
});



test('snapshot and silent restore round-trip validated targets and bends without emitting events', () => {
  const { api, events, storage } = loadApi();
  api.set('project:source', { kind: 'card', cardId: 'provider:target' });
  api.setWaypoints('project:source', [{ x: .25, y: .65 }]);
  const snapshot = api.snapshot();
  const eventCount = events.length;
  api.clear();
  events.length = 0;
  const restored = api.restore(snapshot, { silent: true });
  assert.equal(restored.ok, true);
  assert.equal(api.get('project:source').kind, 'card');
  assert.equal(api.get('project:source').cardId, 'provider:target');
  assert.equal(api.waypoints('project:source')[0].x, .25);
  assert.equal(events.length, 0);
  assert.ok(storage.has(api.storageKey));
  snapshot['project:source'].waypoints[0].x = .9;
  assert.equal(api.waypoints('project:source')[0].x, .25);
});

test('link appearance follows source kind: gold projects, red executors, blue agents and ships', () => {
  const { api } = loadApi();
  const appearance = (sourceId, target) => ({ ...api.linkAppearance(sourceId, target) });
  assert.deepEqual(appearance('project:alpha', { kind: 'ship', shipId: 'ship:craft-1' }), { channel: 'left', stroke: '#f2c75f', feed: false, marker: 'project' });
  assert.deepEqual(appearance('provider:beta', { kind: 'architect' }), { channel: 'right', stroke: '#f0444b', feed: false, marker: 'executor' });
  assert.deepEqual(appearance('lane:4', null), { channel: 'right', stroke: '#f0444b', feed: false, marker: 'executor' });
  assert.deepEqual(appearance('ship:craft-1', { kind: 'ship', shipId: 'ship:craft-2' }), { channel: 'right', stroke: '#52b8ff', feed: true, marker: 'ship' });
  assert.deepEqual(appearance('hero:04-ori', { kind: 'architect' }), { channel: null, stroke: '#52b8ff', feed: false, marker: 'agent' });
  assert.equal(appearance('hero:06-sofa', { kind: 'architect' }).marker, 'reserve');
});

test('a mid-line insert persists a bend on an automatic route and keeps later bends in path order', () => {
  const { api, storage } = loadApi();
  const created = api.insertWaypoint('project:alpha', { x: .8, y: .5 });
  assert.equal(created.ok, true);
  assert.equal(api.get('project:alpha').kind, 'auto');
  const nearer = api.insertWaypoint('project:alpha', { x: .2, y: .5 }, 0);
  assert.equal(nearer.ok, true);
  assert.deepEqual(Array.from(nearer.waypoints, ({ x }) => x), [.2, .8]);
  const saved = JSON.parse(storage.get(api.storageKey));
  assert.equal(saved['project:alpha'].target.kind, 'auto');
  assert.equal(saved['project:alpha'].waypoints.length, 2);
  assert.equal(api.insertWaypoint('not-a-source', { x: .5, y: .5 }).ok, false);
  const reloaded = loadApi(storage.get(api.storageKey)).api;
  assert.equal(reloaded.get('project:alpha').kind, 'auto');
  assert.equal(reloaded.waypoints('project:alpha').length, 2);
});

test('restore validates data and drops card cycles while dispatching normal refresh events', () => {
  const { api, events } = loadApi();
  const result = api.restore({
    'project:a': { target: { kind: 'card', cardId: 'provider:b' }, waypoints: [] },
    'provider:b': { target: { kind: 'card', cardId: 'project:a' }, waypoints: [] },
    'lane:bad': { target: { kind: 'ship', shipId: 'ship:bad/id' }, waypoints: [] },
  });
  assert.equal(result.ok, true);
  assert.equal(api.get('project:a').cardId, 'provider:b');
  assert.equal(api.get('provider:b'), null);
  assert.equal(api.get('lane:bad'), null);
  assert.equal(events.filter((event) => event.type === 'vabes-home-connection').length, 1);
});

test('ship-to-ship geometry is a solid blue line with a feeding wave', () => {
  const ui = loadInteractiveApi();
  const ship2 = new InteractiveElement(ui.doc, 'vfh-map-ship', { left: 220, top: 420, width: 120, height: 70 });
  ship2.dataset.shipId = 'ship:craft-2';
  ship2.parentNode = ui.stage;
  ui.stage.children.push(ship2);
  assert.equal(ui.api.set('ship:craft-1', { kind: 'ship', shipId: 'ship:craft-2' }).ok, true);
  assert.equal(ui.api.layout(ui.stage), true);
  const route = ui.stage.querySelectorAll('.vfh-object-connection').find((node) => node.dataset.routeSource === 'ship:craft-1');
  assert.equal(route.style.stroke, '#52b8ff');
  assert.equal(route.style.strokeWidth, '2px');
  assert.ok(ui.stage.querySelector('.vfh-ship-feed'));
  ui.api._destroy();
});

test('a click on the near half of a line inserts the bend before a farther one', () => {
  const ui = loadInteractiveApi();
  assert.equal(ui.api.set('project:alpha|one', { kind: 'card', cardId: 'provider:beta' }).ok, true);
  assert.equal(ui.api.setWaypoints('project:alpha|one', [{ x: .8, y: 300 / 590 }]).ok, true);
  ui.edge.getTotalLength = () => 1000;
  ui.edge.getPointAtLength = (distance) => ({ x: distance, y: 300 });
  ui.pointer('click', ui.edge, 600, 350);
  const points = ui.api.waypoints('project:alpha|one');
  assert.equal(points.length, 2);
  assert.ok(points[0].x < .6, 'the new bend stays on the clicked half');
  assert.ok(points[1].x > .7, 'the previous bend stays farther along the line');
  ui.api._destroy();
});

test('card edge port helper matches pure module', () => {
  const { api } = loadApi();
  const rect = { left: 180, top: 90, width: 100, height: 40 };
  const toward = { x: 400, y: 110 };
  assert.equal(api.cardEdgePort(rect, toward).x, moduleCardEdgePort(rect, toward).x);
  assert.equal(api.cardEdgePort(rect, toward).y, moduleCardEdgePort(rect, toward).y);
});

test('home-connections source prefers fire sphere for hull magnet selectors', () => {
  assert.match(source, /querySelector\('\[data-ship-fire-sphere\],\.vfh-owl-sphere--fire'\)/);
  assert.match(source, /fireRect\.width > 0 && fireRect\.height > 0/);
});

test('hull magnet module matches embedded selector contract', () => {
  const doc = {
    querySelector(sel) {
      if (String(sel).includes('fire')) {
        return { getBoundingClientRect: () => ({ left: 500, top: 400, width: 80, height: 80, right: 580, bottom: 480 }) };
      }
      return null;
    },
  };
  assert.equal(moduleHullMagnetRect(doc)?.left, 500);
});

test('architect route mid matches pure module when four perches active', () => {
  const { api } = loadApi();
  const stageRect = { left: 40, top: 20, width: 800, height: 472 };
  const doc = {
    querySelector(sel) {
      if (sel === '.vfh-root[data-four-perches="true"]') return {};
      if (sel === '.vfh-root[data-mobile="true"]') return null;
      return null;
    },
  };
  const embedded = api.architectRouteMid(doc, stageRect);
  const pure = moduleArchitectRouteMid(stageRect, { mobile: false });
  assert.equal(embedded.x, pure.x);
  assert.equal(embedded.y, pure.y);
});

test('deliberate mutation: architect route mid ignored without four-perch flag', () => {
  const { api } = loadApi();
  const stageRect = { left: 0, top: 0, width: 1000, height: 590 };
  const doc = { querySelector: () => null };
  assert.equal(api.architectRouteMid(doc, stageRect), null);
});

