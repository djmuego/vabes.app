import test from 'node:test';
import assert from 'node:assert/strict';
import {
  callLobbyBargeHintText,
  callLobbyStatusText,
  formatCallLobbyTimer,
  parseCallLobbyPos,
  clampCallLobbyPos,
  applyCallLobbyPositionStyle,
  bindCallLobbyInteractions,
  refreshCallLobbyLayout,
} from './chats-call-lobby.mjs';
import { renderChatsCallLobbyHTML } from './chats-hub.mjs';

test('callLobbyStatusText handles mute and states', () => {
  assert.equal(callLobbyStatusText('ru', 'listening', true), 'Микрофон выкл.');
  assert.equal(callLobbyStatusText('en', 'speaking', false), 'Speaking');
  assert.equal(callLobbyStatusText('ru', 'mic-off', false), 'Микрофон выкл.');
});

test('formatCallLobbyTimer', () => {
  assert.equal(formatCallLobbyTimer(0), '00:00');
  assert.equal(formatCallLobbyTimer(125), '02:05');
});

test('barge hint copy', () => {
  assert.match(callLobbyBargeHintText('ru'), /перебить/i);
  assert.match(callLobbyBargeHintText('en'), /interrupt/i);
});

test('stored lobby fractions clamp to the chat area', () => {
  const bounds = { width: 400, height: 300, lobbyWidth: 120, lobbyHeight: 80 };
  const pos = parseCallLobbyPos(JSON.stringify({ x: 1.2, y: -0.5 }));
  const clamped = clampCallLobbyPos(pos, bounds);
  assert.ok(clamped.x <= (bounds.width - bounds.lobbyWidth) / bounds.width + 1e-9);
  assert.equal(clamped.y, 0);
});

test('bindCallLobbyInteractions stores drag and tap calls interrupt', () => {
  const storage = new Map();
  const interrupts = [];
  const area = {
    getBoundingClientRect: () => ({ left: 0, top: 0, width: 500, height: 400 }),
  };
  const lobby = {
    dataset: {},
    style: {},
    classList: { add() {}, remove() {} },
    querySelector(sel) {
      if (sel === '.chats-call-lobby__sphere') return sphere;
      if (sel === '.chats-call-lobby__bar') return bar;
      return null;
    },
    contains(node) { return node === sphere || node === bar; },
    setPointerCapture() {},
    releasePointerCapture() {},
    addEventListener(type, fn) { handlers[type] = fn; },
  };
  const sphere = {
    setAttribute() {},
    getAttribute() { return null; },
    closest(sel) { return sel === '.chats-call-lobby__sphere' ? sphere : null; },
  };
  const bar = { closest(sel) { return sel === '.chats-call-lobby__bar' ? bar : null; } };
  const handlers = {};
  lobby.getBoundingClientRect = () => ({ left: 200, top: 250, width: 100, height: 90 });
  bindCallLobbyInteractions({
    lobby,
    area,
    storage: {
      getItem: (k) => storage.get(k) ?? null,
      setItem: (k, v) => storage.set(k, v),
      removeItem: (k) => storage.delete(k),
    },
    getController: () => ({ state: 'speaking', interrupt: () => interrupts.push('tap') }),
  });
  handlers.pointerdown({
    button: 0,
    clientX: 210,
    clientY: 260,
    target: { closest: (sel) => (sel === 'button' ? null : String(sel).includes('sphere') ? sphere : null) },
    preventDefault() {},
  });
  handlers.pointerup({ pointerId: 1, clientX: 211, clientY: 261 });
  assert.deepEqual(interrupts, ['tap']);
});

test('bindCallLobbyInteractions stores drag fractions and restores layout', () => {
  const storage = new Map();
  const posKey = 'tb6.chats.call.lobby.pos';
  const area = {
    getBoundingClientRect: () => ({ left: 0, top: 0, width: 500, height: 400 }),
  };
  const handlers = {};
  const placed = new Set();
  const style = { left: '120px', top: '180px', bottom: '', transform: '' };
  const lobby = {
    dataset: {},
    style,
    classList: {
      add(name) { placed.add(name); },
      remove(name) { placed.delete(name); },
      has(name) { return placed.has(name); },
    },
    querySelector(sel) {
      if (sel === '.chats-call-lobby__sphere') return sphere;
      if (sel === '.chats-call-lobby__bar') return bar;
      return null;
    },
    contains(node) { return node === sphere || node === bar; },
    setPointerCapture() {},
    releasePointerCapture() {},
    addEventListener(type, fn) { handlers[type] = fn; },
    getBoundingClientRect() {
      if (placed.has('chats-call-lobby--placed')) {
        return {
          left: parseFloat(style.left),
          top: parseFloat(style.top),
          width: 100,
          height: 80,
        };
      }
      return { left: 120, top: 180, width: 100, height: 80 };
    },
  };
  const sphere = {
    setAttribute() {},
    getAttribute() { return null; },
    closest(sel) { return sel === '.chats-call-lobby__sphere' ? sphere : null; },
  };
  const bar = { closest(sel) { return sel === '.chats-call-lobby__bar' ? bar : null; } };
  bindCallLobbyInteractions({
    lobby,
    area,
    storage: {
      getItem: (k) => storage.get(k) ?? null,
      setItem: (k, v) => storage.set(k, v),
      removeItem: (k) => storage.delete(k),
    },
    getController: () => null,
    tapDistancePx: 5,
  });
  handlers.pointerdown({
    button: 0,
    pointerId: 1,
    clientX: 200,
    clientY: 250,
    target: { closest: (sel) => (String(sel).includes('sphere') ? sphere : null) },
    preventDefault() {},
  });
  handlers.pointermove({
    pointerId: 1,
    clientX: 260,
    clientY: 300,
    preventDefault() {},
  });
  assert.ok(Math.abs(parseFloat(style.left) - 180) < 0.02);
  assert.ok(Math.abs(parseFloat(style.top) - 230) < 0.02);
  handlers.pointerup({ pointerId: 1, clientX: 260, clientY: 300 });
  assert.ok(storage.has(posKey), 'drag stores lobby fractions');
  const stored = JSON.parse(storage.get(posKey));
  assert.ok(stored.x >= 0 && stored.y >= 0);
  assert.ok(stored.x <= 0.76 && stored.y <= 0.8);
  const restored = refreshCallLobbyLayout(lobby, area, {
    getItem: (k) => storage.get(k) ?? null,
  });
  assert.equal(restored.x, stored.x);
  assert.equal(restored.y, stored.y);
  assert.ok(Math.abs(parseFloat(style.left) - 180) < 0.02);
  assert.ok(Math.abs(parseFloat(style.top) - 230) < 0.02);
});

test('refreshCallLobbyLayout clamps stored lobby fractions', () => {
  const storage = { getItem: () => JSON.stringify({ x: 2, y: -0.3 }) };
  const area = { getBoundingClientRect: () => ({ left: 0, top: 0, width: 500, height: 400 }) };
  const lobby = {
    style: {},
    classList: { add() {}, remove() {} },
    getBoundingClientRect: () => ({ width: 100, height: 80 }),
  };
  const pos = refreshCallLobbyLayout(lobby, area, storage);
  assert.equal(pos.x, 0.8);
  assert.equal(pos.y, 0);
});

test('lobby sphere double click clears stored position', () => {
  const storage = new Map([['tb6.chats.call.lobby.pos', JSON.stringify({ x: 0.5, y: 0.5 })]]);
  const handlers = {};
  const lobby = {
    dataset: {},
    style: {},
    classList: { add() {}, remove() {} },
    querySelector: (sel) => (String(sel).includes('sphere') ? sphere : bar),
    contains: (n) => n === sphere || n === bar,
    getBoundingClientRect: () => ({ left: 100, top: 100, width: 100, height: 80 }),
    addEventListener(type, fn) { handlers[type] = fn; },
  };
  const sphere = { closest: (sel) => (String(sel).includes('sphere') ? sphere : null) };
  const bar = { closest: () => null };
  const area = { getBoundingClientRect: () => ({ left: 0, top: 0, width: 500, height: 400 }) };
  bindCallLobbyInteractions({
    lobby,
    area,
    storage: {
      getItem: (k) => storage.get(k) ?? null,
      setItem: (k, v) => storage.set(k, v),
      removeItem: (k) => storage.delete(k),
    },
    getController: () => ({ state: 'listening' }),
  });
  handlers.dblclick({ target: sphere, preventDefault() {} });
  assert.equal(storage.has('tb6.chats.call.lobby.pos'), false);
});

test('lobby sphere Escape triggers interrupt while speaking', () => {
  const interrupts = [];
  const handlers = {};
  const sphere = {
    closest: (sel) => (String(sel).includes('sphere') ? sphere : null),
    getAttribute: () => '0',
    setAttribute: () => {},
  };
  const bar = { closest: () => null };
  const lobby = {
    dataset: {},
    style: {},
    classList: { add() {}, remove() {} },
    querySelector: (sel) => (String(sel).includes('sphere') ? sphere : bar),
    contains: (n) => n === sphere,
    getBoundingClientRect: () => ({ left: 0, top: 0, width: 100, height: 80 }),
    addEventListener(type, fn) { handlers[type] = fn; },
  };
  bindCallLobbyInteractions({
    lobby,
    area: { getBoundingClientRect: () => ({ left: 0, top: 0, width: 500, height: 400 }) },
    storage: { getItem: () => null, setItem() {}, removeItem() {} },
    getController: () => ({ state: 'speaking', interrupt: () => interrupts.push(1) }),
  });
  handlers.keydown({ target: sphere, key: 'Escape', preventDefault() {} });
  assert.equal(interrupts.length, 1);
});

test('short bar tap does not interrupt speaking', () => {
  const interrupts = [];
  const handlers = {};
  const sphere = { setAttribute() {}, getAttribute() { return null; }, closest: (sel) => (String(sel).includes('sphere') ? sphere : null) };
  const bar = { closest: (sel) => (String(sel).includes('bar') ? bar : null) };
  const lobby = {
    dataset: {},
    style: {},
    classList: { add() {}, remove() {} },
    querySelector(sel) { if (sel === '.chats-call-lobby__sphere') return sphere; if (sel === '.chats-call-lobby__bar') return bar; return null; },
    contains: (n) => n === sphere || n === bar,
    setPointerCapture() {},
    releasePointerCapture() {},
    getBoundingClientRect: () => ({ left: 200, top: 250, width: 100, height: 90 }),
    addEventListener(type, fn) { handlers[type] = fn; },
  };
  bindCallLobbyInteractions({
    lobby,
    area: { getBoundingClientRect: () => ({ left: 0, top: 0, width: 500, height: 400 }) },
    storage: { getItem: () => null, setItem() {}, removeItem() {} },
    getController: () => ({ state: 'speaking', interrupt: () => interrupts.push(1) }),
  });
  handlers.pointerdown({
    button: 0, clientX: 210, clientY: 260,
    target: { closest: (sel) => (sel === 'button' ? null : String(sel).includes('bar') ? bar : sphere) },
    preventDefault() {},
  });
  handlers.pointerup({ pointerId: 1, clientX: 211, clientY: 261, target: bar });
  assert.equal(interrupts.length, 0);
});

test('lobby sphere Space triggers interrupt while speaking', () => {
  const interrupts = [];
  const handlers = {};
  const sphere = {
    closest: (sel) => (String(sel).includes('sphere') ? sphere : null),
    getAttribute: () => '0',
    setAttribute: () => {},
  };
  const bar = { closest: () => null };
  const lobby = {
    dataset: {},
    style: {},
    classList: { add() {}, remove() {} },
    querySelector: (sel) => (String(sel).includes('sphere') ? sphere : bar),
    contains: (n) => n === sphere,
    getBoundingClientRect: () => ({ left: 0, top: 0, width: 100, height: 80 }),
    addEventListener(type, fn) { handlers[type] = fn; },
  };
  bindCallLobbyInteractions({
    lobby,
    area: { getBoundingClientRect: () => ({ left: 0, top: 0, width: 500, height: 400 }) },
    storage: { getItem: () => null, setItem() {}, removeItem() {} },
    getController: () => ({ state: 'speaking', interrupt: () => interrupts.push(1) }),
  });
  handlers.keydown({ target: sphere, key: ' ', preventDefault() {} });
  assert.equal(interrupts.length, 1);
});

test('renderChatsCallLobbyHTML exposes lobby controls and barge hint', () => {
  const esc = (s) => String(s).replace(/&/g, '&amp;');
  const html = renderChatsCallLobbyHTML(esc, 'ru');
  assert.match(html, /data-chats-call-lobby/);
  assert.match(html, /class="chats-call-lobby__sphere"/);
  assert.match(html, /data-call-lobby-mute/);
  assert.match(html, /перебить/i);
});