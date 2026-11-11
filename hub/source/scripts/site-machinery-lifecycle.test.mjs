import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import vm from 'node:vm';

const require = createRequire(import.meta.url);
const ts = require('typescript');
const source = readFileSync(new URL('../src/components/nodes/BuildingActivity.tsx', import.meta.url), 'utf8');
const code = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX, target: ts.ScriptTarget.ES2020 } }).outputText;

function mount() {
  const documentListeners = new Map(), mediaListeners = new Map(), timers = new Map();
  const document = { hidden: false, documentElement: { dataset: {} },
    addEventListener: (name, callback) => documentListeners.set(name, callback),
    removeEventListener: name => documentListeners.delete(name) };
  const media = { matches: false,
    addEventListener: (name, callback) => mediaListeners.set(name, callback),
    removeEventListener: name => mediaListeners.delete(name) };
  let state = null, cleanup, receive, observe, nextTimer = 0, subscribed = true, observing = false;
  const exports = {};
  vm.runInNewContext(code, { exports, document, window: { matchMedia: () => media },
    setTimeout: callback => { const id = ++nextTimer; timers.set(id, callback); return id; },
    clearTimeout: id => timers.delete(id),
    MutationObserver: class { constructor(callback) { observe = callback; } observe() { observing = true; } disconnect() { observing = false; } },
    require: name => {
      if (name === 'react') return { useState: initial => [initial, value => { state = value; }], useEffect: callback => { cleanup = callback(); } };
      if (name === 'react/jsx-runtime') return { jsx: (type, props) => ({ type, props }), jsxs: (type, props) => ({ type, props }) };
      if (name.includes('live/buildingActivity')) return { subscribeBuildingActivity: (_id, callback) => { receive = callback; return () => { subscribed = false; }; } };
      return {};
    },
  });
  exports.BuildingActivity({ projectId: 'project:fixture', garden: false, children: null });
  return {
    pulse: (sequence = 1) => receive({ sequence, effect: 'assembly', durationMs: 2200 }),
    hide: value => { document.hidden = value; documentListeners.get('visibilitychange')?.(); },
    reduce: value => { media.matches = value; mediaListeners.get('change')?.(); },
    disable: value => { document.documentElement.dataset.hubAnimation = value ? 'off' : 'on'; observe?.(); },
    finish: () => { const jobs = [...timers.values()]; timers.clear(); jobs.forEach(callback => callback()); },
    cleanup: () => cleanup(),
    get state() { return state; }, get timers() { return timers.size; },
    get connected() { return subscribed || observing || documentListeners.size > 0 || mediaListeners.size > 0; },
  };
}

for (const gate of ['hide', 'reduce', 'disable']) {
  test(`${gate} cancels the current action, ignores new work, and never replays stale pulses`, () => {
    const app = mount();
    app.pulse(); assert.equal(app.state.sequence, 1); assert.equal(app.timers, 1);
    app[gate](true); assert.equal(app.state, null); assert.equal(app.timers, 0);
    app.pulse(2); assert.equal(app.state, null); assert.equal(app.timers, 0);
    app[gate](false); assert.equal(app.state, null);
    app.pulse(3); assert.equal(app.state.sequence, 3);
    app.finish(); assert.equal(app.state, null);
    app.cleanup(); assert.equal(app.connected, false);
  });
}

test('a replacement event owns the sole expiry; unmount releases listeners and pending timeout', () => {
  const app = mount();
  app.pulse(1); app.pulse(2);
  assert.equal(app.state.sequence, 2); assert.equal(app.timers, 1);
  app.cleanup(); assert.equal(app.timers, 0); assert.equal(app.connected, false);
});
