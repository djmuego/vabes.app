import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const coreSource = fs.readFileSync(new URL('../annotate-core.js', import.meta.url), 'utf8');
const browserUi = fs.readFileSync(new URL('../chats-browser-ui.js', import.meta.url), 'utf8');

test('sandbox attribute selection via core and browser export', () => {
  const context = { location: { origin: 'http://127.0.0.1:7090', port: '7090' }, document: { addEventListener() {} }, crypto: { getRandomValues(a) { a.fill(7); } }, URL, CSS: { escape: v => v } };
  context.globalThis = context;
  context.window = context;
  vm.runInNewContext(coreSource, context, { filename: 'annotate-core.js' });
  vm.runInNewContext(browserUi, context, { filename: 'chats-browser-ui.js' });
  const { iframeSandbox, isLoopbackHost } = context.VabesChatsBrowser;
  assert.equal(isLoopbackHost('localhost'), true);
  assert.equal(iframeSandbox(new URL('http://127.0.0.1:7090/x'), 'http://127.0.0.1:7090'), null);
  assert.match(iframeSandbox(new URL('http://127.0.0.1:5173/x'), 'http://127.0.0.1:7090'), /allow-same-origin/);
});