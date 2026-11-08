import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { assertOwlChatDrawerSource, createOwlChatDrawerSync } from './owl-chat-drawer-bind.mjs';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const owlChatPath = path.join(root, 'app/owl-chat.js');

function mockPanel() {
  const classes = new Set(['vow-panel']);
  return {
    style: { width: '', transition: '', removeProperty: () => {} },
    classList: {
      add: (c) => classes.add(c),
      remove: (c) => classes.delete(c),
      toggle: (c, on) => (on ? classes.add(c) : classes.delete(c)),
      has: (c) => classes.has(c),
    },
    setAttribute: () => {},
    _classes: classes,
  };
}

test('createOwlChatDrawerSync applies dock inset when open on wide viewport', () => {
  const shellClasses = new Set();
  const shellClassList = {
    toggle(c, on) {
      if (on) shellClasses.add(c);
      else shellClasses.delete(c);
    },
  };
  const shellStyle = { props: {}, setProperty(k, v) { this.props[k] = v; } };
  const panel = mockPanel();
  let open = true;
  const sync = createOwlChatDrawerSync({
    getPanel: () => panel,
    getOpen: () => open,
    resolveShell: () => ({ style: shellStyle, classList: shellClassList }),
    window: { innerWidth: 1366, matchMedia: () => ({ matches: false }), addEventListener: () => {} },
  });
  const result = sync.sync();
  assert.equal(result?.layout.mode, 'dock');
  assert.equal(shellStyle.props['--owl-chat-content-inset'], '380px');
  assert.ok(shellClasses.has('owl-chat-drawer-shell-open'));
  assert.ok(panel._classes.has('owl-chat-drawer-dock'));
  open = false;
  sync.sync();
  assert.equal(shellStyle.props['--owl-chat-content-inset'], '0px');
  assert.ok(!shellClasses.has('owl-chat-drawer-shell-open'));
});

test('owl-chat production source wires drawer sync helper', () => {
  const owlChat = fs.readFileSync(owlChatPath, 'utf8');
  assert.doesNotThrow(() => assertOwlChatDrawerSource(owlChat));
});

test('deliberate mutation: sync must read open state from getOpen', () => {
  const shellStyle = { props: {}, setProperty(k, v) { this.props[k] = v; } };
  const panel = mockPanel();
  const sync = createOwlChatDrawerSync({
    getPanel: () => panel,
    getOpen: () => true,
    resolveShell: () => ({ style: shellStyle, classList: new Set() }),
    window: { innerWidth: 1366, matchMedia: () => ({ matches: false }), addEventListener: () => {} },
  });
  sync.sync();
  const wrong = shellStyle.props['--owl-chat-content-inset'] === '0px';
  assert.ok(!wrong, 'mutation: open drawer must reserve content inset');
});
