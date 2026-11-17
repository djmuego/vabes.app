import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

const indexPath = path.join(import.meta.dirname, '..', 'index.html');
const styleId = 'vabes-chats-owner-ux-1109';

function readIndex() {
  return fs.readFileSync(indexPath, 'utf8');
}

function ownerUxCss(html) {
  const open = html.indexOf(`<style id="${styleId}">`);
  assert.ok(open >= 0, 'owner ux style block missing');
  const close = html.indexOf('</style>', open);
  return html.slice(open, close);
}

test('stacked split stylesheet: column layout and row-resize divider below 980px', () => {
  const css = ownerUxCss(readIndex());
  assert.match(css, /max-width:980px[\s\S]*chats-vsc-split\{flex-direction:column/);
  assert.match(css, /chats-vsc-workspace-divider\{display:block;flex:0 0 10px;cursor:row-resize/);
  assert.match(css, /max-width:980px\)\{body\.dashboard-sec-chats \.chats-vsc-workspace-divider,[\s\S]*cursor:row-resize/);
  assert.doesNotMatch(css, /max-width:980px\)\{body\.dashboard-sec-chats \.chats-vsc-workspace-divider\{display:none/);
});

function workspaceStackSource(html) {
  const hubEnd = html.indexOf('<!-- VABES_CHATS_HUB_END -->');
  assert.ok(hubEnd >= 0);
  const start = html.indexOf('function chatsSplitStacked(', hubEnd);
  const end = html.indexOf('document.addEventListener(\'pointerdown\',event=>{', start);
  assert.ok(start >= 0 && end > start);
  return html.slice(start, end);
}

function loadWorkspaceApi(html) {
  const storage = new Map();
  const split = {
    style: { properties: new Map(), getPropertyValue(name) {
      return this.properties.get(name) ?? '';
    }, setProperty(name, value) {
      this.properties.set(name, value);
    } },
    querySelector: () => divider,
    querySelectorAll: () => [],
    closest: () => null,
    toggleAttribute() {},
  };
  const divider = {
    parentElement: split,
    attributes: new Map(),
    setAttribute(k, v) { this.attributes.set(k, String(v)); },
    getAttribute(k) { return this.attributes.get(k) ?? null; },
  };
  const context = {
    getComputedStyle(target) {
      return { flexDirection: target.__stacked ? 'column' : 'row' };
    },
    chatsWsStore: key => key,
    lsSet(key, value) { storage.set(key, value); },
    lsGet: (key, fb) => storage.get(key) ?? fb,
    globalThis: {},
  };
  context.globalThis = context;
  split.__stacked = true;
  const source = workspaceStackSource(html) + '\nthis.api={chatsSplitStacked,syncChatsWorkspaceDividerAria,setChatsWorkspaceWidth,setChatsWorkspaceHeight,setChatsWorkspaceFull};';
  vm.runInNewContext(source, context);
  return { ...context.api, storage, split, divider, storage };
}

test('workspace height clamped 18–92 and stored under chats.workspace.height', () => {
  const api = loadWorkspaceApi(readIndex());
  api.setChatsWorkspaceHeight(api.split, 5);
  assert.equal(api.split.style.getPropertyValue('--workspace-pane-height'), '18%');
  api.setChatsWorkspaceHeight(api.split, 99);
  assert.equal(api.split.style.getPropertyValue('--workspace-pane-height'), '92%');
  assert.equal(api.storage.get('chats.workspace.height'), '92');
});

test('divider aria orientation follows stacked layout', () => {
  const api = loadWorkspaceApi(readIndex());
  api.split.__stacked = true;
  api.setChatsWorkspaceHeight(api.split, 40);
  assert.equal(api.divider.getAttribute('aria-orientation'), 'horizontal');
  assert.equal(api.divider.getAttribute('aria-valuemin'), '18');
  assert.equal(api.divider.getAttribute('aria-valuemax'), '92');
  api.split.__stacked = false;
  api.setChatsWorkspaceWidth(api.split, 50);
  assert.equal(api.divider.getAttribute('aria-orientation'), 'vertical');
  assert.equal(api.divider.getAttribute('aria-valuemin'), '28');
});

test('stacked keyboard step uses ArrowUp/Down by 4 and Home/End limits', () => {
  const html = readIndex();
  assert.match(html, /ArrowUp.*?4:-4/s);
  assert.match(html, /event\.key==='Home'\?18:event\.key==='End'\?92/);
});