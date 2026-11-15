import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';

const code = ts.transpileModule(fs.readFileSync(new URL('../src/live/cityPlayTool.ts', import.meta.url), 'utf8'), {
  compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS },
}).outputText;

function fixture() {
  let now = 0, nextTimer = 0;
  const timers = new Map(), observers = new Set();
  class Events {
    listeners = new Map();
    addEventListener(name, fn) { const set = this.listeners.get(name) ?? new Set(); set.add(fn); this.listeners.set(name, set); }
    removeEventListener(name, fn) { this.listeners.get(name)?.delete(fn); }
    dispatch(name, target, values = {}) {
      const event = { target, button: 0, pointerId: 1, clientX: 50, clientY: 60, detail: 1,
        prevented: false, stopped: false, ...values,
        preventDefault() { this.prevented = true; }, stopImmediatePropagation() { this.stopped = true; } };
      for (const fn of [...(this.listeners.get(name) ?? [])]) { fn(event); if (event.stopped) break; }
      return event;
    }
    count() { return [...this.listeners.values()].reduce((n, set) => n + set.size, 0); }
  }
  class Element extends Events {
    constructor(tag = 'div', className = '', dataset = {}) {
      super(); this.tagName = tag; this.className = className; this.dataset = dataset;
      this.attributes = {}; this.style = {}; this.children = []; this.parentElement = null;
      this.classList = { add: name => { this.className += ' ' + name; } };
    }
    get isConnected() { return this.root || !!this.parentElement?.isConnected; }
    setAttribute(name, value) { this.attributes[name] = value; if (name === 'class') this.className = value; }
    append(...children) { for (const child of children) { child.parentElement = this; this.children.push(child); } }
    remove() { if (this.parentElement) this.parentElement.children = this.parentElement.children.filter(child => child !== this); this.parentElement = null; }
    contains(child) { return child === this || this.children.some(node => node.contains(child)); }
    matches(selector) {
      return selector.split(',').some(part => {
        const tag = part.match(/^[a-z]+/)?.[0];
        if (tag && tag !== this.tagName) return false;
        for (const match of part.matchAll(/\.([\w-]+)/g)) if (!this.className.split(/\s+/).includes(match[1])) return false;
        for (const match of part.matchAll(/\[([\w-]+)(?:="([^"]+)")?\]/g)) {
          const name = match[1];
          const value = name.startsWith('data-') ? this.dataset[name.slice(5).replace(/-([a-z])/g, (_, c) => c.toUpperCase())] : this.attributes[name];
          if (value === undefined || (match[2] !== undefined && value !== match[2])) return false;
        }
        return true;
      });
    }
    closest(selector) { for (let node = this; node; node = node.parentElement) if (node.matches(selector)) return node; return null; }
    getBoundingClientRect() { return { left: 10, top: 20 }; }
  }
  const document = new Events();
  document.hidden = false;
  document.documentElement = new Element('html'); document.documentElement.root = true;
  document.createElement = tag => new Element(tag);
  document.createElementNS = (namespaceURI, tag) => Object.assign(new Element(tag), { namespaceURI });
  const window = new Events();
  window.setTimeout = (fn, delay) => { const id = ++nextTimer; timers.set(id, { fn, at: now + delay }); return id; };
  window.clearTimeout = id => timers.delete(id);
  const advance = ms => {
    now += ms;
    for (const [id, timer] of [...timers]) if (timer.at <= now) { timers.delete(id); timer.fn(); }
  };
  class MutationObserver {
    constructor(fn) { this.fn = fn; }
    observe() { observers.add(this); }
    disconnect() { observers.delete(this); }
  }
  const exports = {};
  vm.runInNewContext(code, { exports, document, window, Element, MutationObserver, performance: { now: () => now } });
  const map = new Element('div', 'react-flow');
  const sourceActor = new Element('div', 'gx-ground-actor', { groundHero: '01-vabes' });
  const source = new Element('section', 'gx-crew-popover'); sourceActor.append(source); map.append(sourceActor);
  const peer = new Element('div', 'gx-ground-actor', { groundHero: '09-adam' });
  const peerHit = new Element('button', 'gx-ground-actor__hit'); peer.append(peerHit); map.append(peer);
  const building = new Element('div', 'react-flow__node', { id: 'building:moon' }); building.setAttribute('role', 'button');
  const art = new Element('svg', 'gx-site'); const control = new Element('button'); building.append(art, control); map.append(building);
  const toolbar = new Element('div', 'react-flow__controls'); const toolbarButton = new Element('button'); toolbar.append(toolbarButton); map.append(toolbar);
  const outside = new Element('button'); document.documentElement.append(map, outside);
  const targets = [{ id: '09-adam', kind: 'hero', label: 'Adam' }, { id: 'project:moon', kind: 'project', label: 'Луна' }];
  const scenes = [], messages = []; let stopped = 0;
  const start = (mode = 'shareGingerbread') => exports.startCityPlayTool({ source, heroName: 'Vabes', mode, getTargets: () => targets,
    onScene: (action, target) => { scenes.push({ action, target }); return 'Vabes уже в пути.'; },
    onFeedback: message => messages.push(message), onStopped: () => stopped++,
  });
  const tap = (target, values = {}) => {
    document.dispatch('pointerdown', target, values);
    const up = document.dispatch('pointerup', target, values);
    const click = document.dispatch('click', target, values);
    return { up, click };
  };
  return { ...exports, start, tap, document, window, map, source, peerHit, art, control, toolbarButton, outside, targets, scenes,
    messages, advance, observers, timers, get stopped() { return stopped; },
  };
}

test('map IDs resolve only to currently available heroes and projects; random selection is bounded', () => {
  const f = fixture();
  assert.equal(f.cityPlayTarget(f.targets, '09-adam'), f.targets[0]);
  assert.equal(f.cityPlayTarget(f.targets, undefined, 'building:moon'), f.targets[1]);
  assert.equal(f.cityPlayTarget(f.targets, undefined, 'project:moon'), f.targets[1]);
  assert.equal(f.cityPlayTarget(f.targets, '01-vabes'), undefined);
  assert.equal(f.cityPlayTarget(f.targets, undefined, 'building:missing'), undefined);
  assert.equal(f.randomCityPlayTarget([]), undefined);
  for (const [value, index] of [[-1, 0], [0, 0], [.99, 1], [1, 1], [Infinity, 0]])
    assert.equal(f.randomCityPlayTarget(f.targets, () => value), f.targets[index]);
});

test('delegating to building artwork calls the existing scene once and consumes its opening click', () => {
  const f = fixture(); assert.equal(f.start('whipCrack'), true);
  const result = f.tap(f.art);
  assert.deepEqual(f.scenes, [{ action: 'whipCrack', target: f.targets[1] }]);
  assert.equal(result.click.prevented, true);
  assert.equal(f.isCityPlayToolActive(), false);
  assert.equal(f.map.dataset.cityPlayTool, undefined);
  assert.equal(f.document.count() + f.window.count() + f.observers.size + f.timers.size, 0);
  assert.equal(f.map.children.some(child => child.className.includes('gx-city-play-status')), false);
});

test('touch targeting ignores unrelated UI, map drags and stale destinations', () => {
  const f = fixture(); f.start('highfive');
  for (const target of [f.outside, f.toolbarButton, f.control, f.source]) {
    const { up, click } = f.tap(target); assert.equal(up.prevented || click.prevented, false);
  }
  f.document.dispatch('pointerdown', f.peerHit);
  f.document.dispatch('pointerup', f.peerHit, { clientX: 90 });
  assert.equal(f.scenes.length, 0);
  assert.equal(f.document.dispatch('click', f.outside, { clientX: 90 }).prevented, false);
  f.targets.splice(0, 1);
  f.tap(f.peerHit, { pointerType: 'touch' });
  assert.equal(f.scenes.length, 0); assert.equal(f.isCityPlayToolActive(), true);
  f.tap(f.art, { pointerType: 'touch' });
  assert.equal(f.scenes.length, 1); assert.equal(f.isCityPlayToolActive(), false);
});

test('freestyle creates only a local short-lived swoosh, persists, and cancels cleanly with Escape', () => {
  const f = fixture(); f.start('cursorWhip');
  assert.equal(f.map.dataset.cityPlayTool, 'whip');
  f.tap(f.map); f.tap(f.map);
  assert.equal(f.scenes.length, 0); assert.equal(f.isCityPlayToolActive(), true);
  assert.equal(f.map.children.filter(child => child.tagName === 'svg').length, 1);
  f.advance(500);
  assert.equal(f.map.children.filter(child => child.tagName === 'svg').length, 0);
  f.tap(f.peerHit); assert.equal(f.scenes.length, 0);
  f.document.dispatch('keydown', f.source, { key: 'Escape' });
  assert.equal(f.isCityPlayToolActive(), false);
  assert.equal(f.document.count() + f.window.count() + f.observers.size + f.timers.size, 0);
});

test('cancel button, right-click, hidden page, navigation and removed source clean the tool', () => {
  for (const cancel of [
    f => f.map.children.find(child => child.className.includes('gx-city-play-status')).children[1].dispatch('click'),
    f => f.document.dispatch('contextmenu', f.map),
    f => { f.document.hidden = true; f.document.dispatch('visibilitychange'); },
    f => f.window.dispatch('pagehide'),
    f => { f.source.remove(); for (const observer of [...f.observers]) observer.fn(); },
    f => f.stopCityPlayTool(),
  ]) {
    const f = fixture(); f.start(); cancel(f);
    assert.equal(f.isCityPlayToolActive(), false);
    assert.equal(f.stopped, 1);
    assert.equal(f.document.count() + f.window.count() + f.observers.size + f.timers.size, 0);
  }
});

test('rearming replaces the previous mode and keyboard clicks remain available', () => {
  const f = fixture(); f.start('cursorWhip'); f.start('snowball');
  assert.equal(f.stopped, 1);
  assert.equal(f.map.children.filter(child => child.className.includes('gx-city-play-status')).length, 1);
  f.document.dispatch('pointerdown', f.peerHit);
  f.document.dispatch('pointerup', f.peerHit);
  assert.equal(f.document.dispatch('click', f.peerHit, { detail: 0 }).prevented, false);
  f.advance(800);
  assert.equal(f.document.count() + f.window.count() + f.observers.size + f.timers.size, 0);
  assert.equal(f.scenes[0].action, 'snowball');
});
