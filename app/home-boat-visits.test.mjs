import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import vm from 'node:vm';

const source = await readFile(new URL('./home-boat-visits.js', import.meta.url), 'utf8');

class ElementStub {
  constructor(doc, className = '') {
    this.ownerDocument = doc;
    this.className = className;
    this.dataset = {};
    this.style = { values: new Map(), setProperty(key, value) { this.values.set(key, value); } };
    this.children = [];
    this.hidden = false;
    this.attributes = {};
    this.classList = { add: (name) => { this.className += ` ${name}`; } };
  }
  append(...nodes) { for (const node of nodes) node.parentNode = this; this.children.push(...nodes); }
  remove() {
    this.removed = true;
    if (this.parentNode) this.parentNode.children = this.parentNode.children.filter((node) => node !== this);
  }
  setAttribute(key, value) { this.attributes[key] = value; }
  addEventListener() {}
  removeEventListener() {}
  querySelector() { return null; }
  getBoundingClientRect() { return { left: 0, top: 0, width: 100, height: 80 }; }
}

function setup() {
  const doc = {
    hidden: false,
    createElement: () => new ElementStub(doc),
    createElementNS: () => new ElementStub(doc),
    addEventListener() {},
    removeEventListener() {},
    head: new ElementStub(null),
  };
  const stage = new ElementStub(doc);
  stage.contains = (node) => stage.children.includes(node);
  stage.querySelector = (selector) => stage.children.find((node) => {
    if (selector.includes('data-pilot-id')) return node.dataset.pilotId === selector.match(/data-pilot-id="([^"]+)/)?.[1];
    if (selector.includes('data-helper-id')) return node.dataset.helperId === selector.match(/data-helper-id="([^"]+)/)?.[1];
    return false;
  }) || null;
  for (const id of ['06-sofa', '07-pip', '08-patch']) {
    const ship = new ElementStub(doc, 'vfh-map-ship');
    ship.dataset.pilotId = id;
    ship.dataset.shipId = 'ship:craft-' + id;
    const helper = new ElementStub(doc, 'vfh-helper');
    helper.dataset.helperId = id;
    stage.append(ship, helper);
  }
  const context = vm.createContext({
    document: doc,
    VabesHomeLayout: { seat: (hero) => 'ship:craft-' + hero.slice(5) },
  });
  vm.runInContext(source, context);
  return { api: context.VabesBoatVisits, stage, context };
}

test('rides out, docks with a temporary prop, returns, and clears its visual offsets', () => {
  const { api, stage } = setup();
  const visits = api.mount(stage);
  const ship = stage.querySelector('.vfh-map-ship[data-pilot-id="06-sofa"]');
  const helper = stage.querySelector('.vfh-helper[data-helper-id="06-sofa"]');
  const sample = (t) => ({ x: 100 + 200 * t, y: 80 + 20 * t });
  assert.equal(visits.visit({ heroId: 'hero:06-sofa', sourceId: 'project:demo', action: 'candy', sample }), true);
  visits.tick(0, { active: true });
  visits.tick(450, { active: true });
  assert.equal(ship.style.values.get('--vfh-ride-x'), '75px');
  visits.tick(900, { active: true });
  assert.equal(ship.dataset.visitAction, 'candy');
  assert.equal(helper.children.some((node) => node.className === 'vfh-visit-prop'), true);
  visits.tick(1700, { active: true });
  visits.tick(2150, { active: true });
  assert.equal(ship.style.values.get('--vfh-ride-x'), '75px');
  visits.tick(2600, { active: true });
  assert.equal(ship.style.values.get('--vfh-ride-x'), '0px');
  assert.equal(helper.style.values.get('--vfh-ride-y'), '0px');
  assert.equal(ship.dataset.visitAction, undefined);
  assert.equal(helper.children.some((node) => node.className === 'vfh-visit-prop'), false);
  assert.equal(visits.visit({ heroId: '06-sofa', sample }), false);
  assert.equal(visits.visit({ heroId: '06-sofa', sample, force: true }), true);
  visits.destroy();
});

test('caps concurrent visits and clears motion when hidden or the seat changes', () => {
  const { api, stage, context } = setup();
  const visits = api.mount(stage);
  const sample = (t) => ({ x: 10 + t * 50, y: 20 });
  assert.equal(visits.visit({ heroId: '06-sofa', sample }), true);
  assert.equal(visits.visit({ heroId: '07-pip', sample }), true);
  assert.equal(visits.visit({ heroId: '08-patch', sample }), false);
  visits.tick(100, { active: true });
  visits.tick(200, { active: false });
  assert.equal(stage.querySelector('.vfh-map-ship[data-pilot-id="06-sofa"]').style.values.get('--vfh-ride-x'), '0px');
  assert.equal(visits.tick(300, { active: true }), 0);

  assert.equal(visits.visit({ heroId: '08-patch', sample }), true);
  visits.tick(400, { active: true });
  context.VabesHomeLayout.seat = () => null;
  assert.equal(visits.tick(500, { active: true }), 0);
  assert.equal(stage.querySelector('.vfh-map-ship[data-pilot-id="08-patch"]').style.values.get('--vfh-ride-x'), '0px');
  visits.destroy();
});
