import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const coreSource = fs.readFileSync(new URL('../annotate-core.js', import.meta.url), 'utf8');

function loadCore(extra = {}) {
  const context = { globalThis: {}, crypto: { getRandomValues(arr) { for (let i = 0; i < arr.length; i++) arr[i] = i + 1; } }, CSS: { escape: v => v }, URL, ...extra };
  context.globalThis = context;
  vm.runInNewContext(coreSource, context, { filename: 'annotate-core.js' });
  return context.VabesAnnotateCore;
}

test('generateNonce uses crypto.getRandomValues', () => {
  const core = loadCore();
  assert.match(core.generateNonce(), /^[0-9a-f]{32}$/);
  assert.throws(() => core.generateNonce({}));
});

test('acceptBoardMessage and protocol types', () => {
  const core = loadCore();
  const frame = {};
  const event = { source: frame, data: { type: core.messageType('picked'), nonce: 'a', payload: { selector: 'body' } } };
  assert.equal(core.acceptBoardMessage(event, { activeFrameWindow: {}, expectedNonce: 'a' }), null);
  assert.equal(core.acceptBoardMessage(event, { activeFrameWindow: frame, expectedNonce: 'b' }), null);
  assert.ok(core.acceptBoardMessage(event, { activeFrameWindow: frame, expectedNonce: 'a' }));
});

test('bridge parent origin gate', () => {
  const core = loadCore();
  assert.equal(core.isLocalBoardOrigin('http://127.0.0.1:7090', 7090), true);
  assert.equal(core.isLocalBoardOrigin('http://evil.example:7090', 7090), false);
  assert.equal(core.shouldBridgeAcceptParent({ origin: 'http://127.0.0.1:7090' }, 7090), true);
});

test('iframe sandbox per origin kind and deceptive hosts', () => {
  const core = loadCore();
  const board = 'http://127.0.0.1:7090';
  assert.equal(core.iframeSandboxAttribute('http://127.0.0.1:7090/galaxy', board, 7090), null);
  assert.match(core.iframeSandboxAttribute('http://127.0.0.1:5173/', board, 7090), /allow-same-origin/);
  assert.equal(core.iframeSandboxAttribute('https://example.com', board, 7090), 'allow-scripts allow-forms allow-popups');
  assert.equal(core.iframeSandboxAttribute('http://127.0.0.1.evil.example/', board, 7090), 'allow-scripts allow-forms allow-popups');
  assert.equal(core.iframeSandboxAttribute('http://localhost@evil.example/', board, 7090), 'allow-scripts allow-forms allow-popups');
  assert.equal(core.iframeSandboxAttribute('http://evil.example/#127.0.0.1:3000', board, 7090), 'allow-scripts allow-forms allow-popups');
  assert.equal(core.isLoopbackHost('127.0.0.1.evil.example'), false);
});

test('buildElementReference includes vue and react hints', () => {
  const core = loadCore();
  const doc = { body: { nodeType: 1, children: [] }, querySelectorAll: () => [], location: { href: 'http://127.0.0.1/' } };
  const button = {
    nodeType: 1, ownerDocument: doc, parentElement: doc.body, localName: 'button', tagName: 'BUTTON', textContent: 'Save', children: [],
    cloneNode: () => ({ attributes: [], removeAttribute() {}, outerHTML: '<button></button>', children: [] }),
    getBoundingClientRect: () => ({ x: 0, y: 0, width: 10, height: 10 }),
    _debugSource: { fileName: 'Widget.tsx', lineNumber: 2 },
  };
  const view = { getComputedStyle: () => ({ getPropertyValue: () => 'block' }), innerWidth: 100, innerHeight: 100, devicePixelRatio: 1 };
  doc.body.children = [button];
  const ref = core.buildElementReference(button, view);
  assert.equal(ref.sourceFile, 'Widget.tsx');
  assert.equal(ref.selector, 'button');
});