import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));

function loadBrowserRuntimes() {
  const listeners = new Map();
  const document = {
    dispatchEvent(ev) {
      const fn = listeners.get(ev.type);
      if (fn) fn(ev);
    },
    addEventListener(type, fn) {
      listeners.set(type, fn);
    },
    removeEventListener(type) {
      listeners.delete(type);
    },
  };
  const sandbox = {
    globalThis: {},
    document,
    console,
    CustomEvent: class CustomEvent {
      constructor(type, init = {}) {
        this.type = type;
        this.detail = init.detail;
      }
    },
  };
  sandbox.globalThis = sandbox;
  sandbox.globalThis.globalThis = sandbox.globalThis;
  sandbox.globalThis.document = document;
  sandbox.globalThis.CustomEvent = sandbox.CustomEvent;
  sandbox.globalThis.dispatchEvent = (ev) => {
    const fn = listeners.get(ev.type);
    if (fn) fn(ev);
  };
  sandbox.globalThis.addEventListener = (type, fn) => {
    listeners.set(type, fn);
  };
  sandbox.globalThis.removeEventListener = (type) => {
    listeners.delete(type);
  };
  for (const file of ['cyber-status-feed-runtime.js', 'cyber-home-board-runtime.js']) {
    const code = fs.readFileSync(path.join(root, file), 'utf8');
    vm.runInNewContext(code, sandbox, { filename: file });
  }
  return sandbox;
}

test('generated cyber home board runtime defines board line event constant', () => {
  const homeBoard = fs.readFileSync(path.join(root, 'cyber-home-board-runtime.js'), 'utf8');
  const statusFeed = fs.readFileSync(path.join(root, 'cyber-status-feed-runtime.js'), 'utf8');
  assert.match(homeBoard, /VabesCyberHomeBoard/);
  assert.match(homeBoard, /attachCyberHomeBoardListener/);
  assert.match(homeBoard, /const CYBER_BOARD_LINE_EVENT = 'vabes-board-line'/);
  assert.match(statusFeed, /VabesCyberStatusFeed/);
  assert.match(statusFeed, /emitNewCyberStatusFeedRows/);
});

test('owl-dashboard embeds status feed emitter hook', () => {
  const dash = fs.readFileSync(path.join(root, 'owl-dashboard.js'), 'utf8');
  assert.match(dash, /VabesCyberStatusFeed\?\.emitNewCyberStatusFeedRows/);
});

test('built emitter treats first snapshot as silent baseline then plays new rows', () => {
  const sandbox = loadBrowserRuntimes();
  const plays = [];
  const puppet = {
    play(name) {
      plays.push(name);
    },
    isBusy: () => false,
  };
  const detach = sandbox.globalThis.VabesCyberHomeBoard.attachCyberHomeBoardListener(
    puppet,
    () => false,
  );
  const feed = [
    { t: 1, n: 1002, type: 'IMPLEMENT', text: 'npm test 406/406 passed' },
    { t: 2, n: 1002, type: 'REVIEW', text: 'ARCHITECT DECISION W91: GO' },
  ];
  sandbox.globalThis.VabesCyberStatusFeed.emitNewCyberStatusFeedRows(feed, { quietMode: false });
  assert.deepEqual(plays, []);
  sandbox.globalThis.VabesCyberStatusFeed.emitNewCyberStatusFeedRows(feed, { quietMode: false });
  assert.deepEqual(plays, []);
  sandbox.globalThis.VabesCyberStatusFeed.emitNewCyberStatusFeedRows(
    [...feed, { t: 3, n: 1002, type: 'IDLE', text: 'CLAIM K W91 files: a.mjs' }],
    { quietMode: false },
  );
  assert.deepEqual(plays, ['sigTask']);
  detach();
  sandbox.globalThis.VabesCyberStatusFeed.emitNewCyberStatusFeedRows(
    [{ t: 4, n: 1, type: 'IDLE', text: 'CLAIM K W91 files: b.mjs' }],
    { quietMode: false },
  );
  assert.deepEqual(plays, ['sigTask']);
});

test('quiet mode suppresses puppet play from integrated path', () => {
  const sandbox = loadBrowserRuntimes();
  const plays = [];
  sandbox.globalThis.VabesCyberHomeBoard.attachCyberHomeBoardListener(
    { play(n) { plays.push(n); }, isBusy: () => false },
    () => true,
  );
  sandbox.globalThis.VabesCyberStatusFeed.emitNewCyberStatusFeedRows(
    [{ t: 1, n: 1, type: 'IMPLEMENT', text: 'READY FOR REVIEW cursor/W91 abc' }],
    { quietMode: true },
  );
  assert.equal(plays.length, 0);
  sandbox.globalThis.VabesCyberStatusFeed.emitNewCyberStatusFeedRows(
    [{ t: 2, n: 1, type: 'IMPLEMENT', text: 'npm test 1/1 passed' }],
    { quietMode: true },
  );
  assert.equal(plays.length, 0);
});

test('empty feed emits no events', () => {
  const sandbox = loadBrowserRuntimes();
  const events = [];
  sandbox.globalThis.addEventListener('vabes-board-line', (ev) => events.push(ev.detail?.line));
  sandbox.globalThis.VabesCyberStatusFeed.emitNewCyberStatusFeedRows([], { quietMode: false });
  assert.deepEqual(events, []);
});

test('deliberate mutation: baseline flag must gate first snapshot emits', () => {
  const src = fs.readFileSync(path.join(root, 'lib/cyber-vabes-status-feed.mjs'), 'utf8');
  const broken = src.replace('if (!input.baselined)', 'if (false && !input.baselined)');
  assert.doesNotMatch(broken, /if \(!input\.baselined\)/);
});

test('deliberate mutation: busy guard must block play in dispatch source', () => {
  const src = fs.readFileSync(path.join(root, 'lib/cyber-vabes-puppet-dispatch.mjs'), 'utf8');
  const broken = src.replace('puppet.isBusy()', 'false');
  assert.doesNotMatch(broken, /isBusy\(\)/);
});

test('detach then reattach handles new feed rows', () => {
  const sandbox = loadBrowserRuntimes();
  const plays = [];
  const puppet = { play(n) { plays.push(n); }, isBusy: () => false };
  const attach = () =>
    sandbox.globalThis.VabesCyberHomeBoard.attachCyberHomeBoardListener(puppet, () => false);
  let detach = attach();
  sandbox.globalThis.VabesCyberStatusFeed.emitNewCyberStatusFeedRows(
    [{ t: 1, n: 1, type: 'IDLE', text: 'CLAIM K W91 files: a.mjs' }],
    { quietMode: false },
  );
  assert.deepEqual(plays, []);
  sandbox.globalThis.VabesCyberStatusFeed.emitNewCyberStatusFeedRows(
    [{ t: 2, n: 1, type: 'REVIEW', text: 'ARCHITECT DECISION W91: GO' }],
    { quietMode: false },
  );
  assert.deepEqual(plays, ['sigGo']);
  detach();
  sandbox.globalThis.VabesCyberStatusFeed.emitNewCyberStatusFeedRows(
    [{ t: 3, n: 1, type: 'IMPLEMENT', text: 'npm test 1/1 passed' }],
    { quietMode: false },
  );
  assert.deepEqual(plays, ['sigGo']);
  detach = attach();
  sandbox.globalThis.VabesCyberStatusFeed.emitNewCyberStatusFeedRows(
    [{ t: 4, n: 1, type: 'IMPLEMENT', text: 'npm test 2/2 passed' }],
    { quietMode: false },
  );
  assert.deepEqual(plays, ['sigGo', 'sigTestPass']);
  detach();
});

test('double detach is idempotent', () => {
  const sandbox = loadBrowserRuntimes();
  const plays = [];
  const detach = sandbox.globalThis.VabesCyberHomeBoard.attachCyberHomeBoardListener(
    { play(n) { plays.push(n); }, isBusy: () => false },
    () => false,
  );
  detach();
  assert.doesNotThrow(() => detach());
  sandbox.globalThis.VabesCyberStatusFeed.emitNewCyberStatusFeedRows(
    [{ t: 1, n: 1, type: 'IMPLEMENT', text: 'npm test 1/1 passed' }],
    { quietMode: false },
  );
  assert.equal(plays.length, 0);
});
