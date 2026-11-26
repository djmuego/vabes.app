import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const coreSource = fs.readFileSync(new URL('../annotate-core.js', import.meta.url), 'utf8');
const browserUi = fs.readFileSync(new URL('../chats-browser-ui.js', import.meta.url), 'utf8');

test('production scripts do not use wildcard postMessage or Math.random nonce', () => {
  assert.doesNotMatch(browserUi, /postMessage\([^)]*,\s*'\*'/);
  assert.doesNotMatch(browserUi, /Math\.random/);
  const bridge = fs.readFileSync(new URL('../annotate-bridge.js', import.meta.url), 'utf8');
  assert.doesNotMatch(bridge, /postMessage\([^)]*,\s*'\*'/);
});

test('hotkey Ctrl+Shift+D and Alt+Shift+A are wired', () => {
  assert.match(browserUi, /event\.ctrlKey && event\.shiftKey/);
  assert.match(browserUi, /event\.altKey && event\.shiftKey/);
});

test('picker module uses core reference builder and five element cap', () => {
  assert.match(browserUi, /core\.buildElementReference/);
  assert.match(browserUi, /core\.generateNonce/);
  assert.match(browserUi, /core\.ANNOTATE_MAX_ELEMENTS/);
  assert.match(browserUi, /event\.key === 'Escape'/);
  assert.match(browserUi, /event\.key === 'Enter' && !event\.shiftKey/);
});

test('core is loaded before browser bundle consumers', () => {
  const bundle = `${coreSource}\n${browserUi}`;
  const context = {
    URL, CSS: { escape: v => v }, location: { origin: 'http://127.0.0.1:7090', port: '7090' },
    crypto: { getRandomValues(buf) { buf.fill(3); } },
    document: { addEventListener() {} }, window: null,
  };
  context.window = context;
  vm.runInNewContext(bundle, context, { filename: 'browser-bundle.js' });
  assert.ok(context.VabesAnnotateCore);
  assert.ok(context.VabesChatsBrowser);
});