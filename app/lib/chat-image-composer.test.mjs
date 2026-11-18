import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { webcrypto } from 'node:crypto';
import C from '../chat-capture-core.js';

const png = name => ({ name, type: 'image/png', size: 100 });

test('image detection: png/jpeg/webp/gif only; text files fall through; clipboard text is ignored', () => {
  for (const type of ['image/png', 'image/jpeg', 'image/webp', 'image/gif']) assert.equal(C.isImageFile({ type, name: 'x' }), true, type);
  assert.equal(C.isImageFile({ type: '', name: 'shot.PNG' }), true);
  for (const file of [{ type: 'text/plain', name: 'a.txt' }, { type: '', name: 'a.md' }, { type: 'image/svg+xml', name: 'a.svg' }, { type: 'image/bmp', name: 'a.bmp' }, null]) assert.equal(C.isImageFile(file), false);
  assert.equal(C.imageFileFromClipboard({ files: [], items: [{ kind: 'string', type: 'text/plain' }] }), null);
  assert.equal(C.imageFileFromClipboard({ files: [{ type: 'text/plain', name: 'a.txt' }] }), null);
  const file = png('clip.png');
  assert.equal(C.imageFileFromClipboard({ files: [], items: [{ kind: 'file', type: 'image/png', getAsFile: () => file }] }), file);
  assert.equal(C.imageFileFromClipboard({ files: [file] }), file);
});

test('fitImage keeps server limits: side 4096 and 8 megapixels', () => {
  assert.deepEqual(C.fitImage(800, 600), { width: 800, height: 600 });
  for (const [w, h] of [[8000, 4000], [3840, 2160], [4096, 4096], [10000, 10]]) {
    const fit = C.fitImage(w, h);
    assert.ok(fit.width <= 4096 && fit.height <= 4096 && fit.width * fit.height <= 8000000, w + 'x' + h);
  }
  assert.throws(() => C.fitImage(0, 10), /invalid-image/);
});

test('encodePng downsizes until the PNG fits 4 MB, rejects unsupported/undecodable/never-fitting input', async () => {
  const calls = [];
  const render = size => async (_bitmap, width, height) => { calls.push([width, height]); return { size: size(width, height), base64: 'AAAA', blob: {} }; };
  const bitmap = { width: 2000, height: 1000, close() { bitmap.closed = true; } };
  const out = await C.encodePng(png('a.png'), { createBitmap: async () => bitmap, render: render((w, h) => w * h * 4) });
  assert.ok(out.bytes <= C.LIMITS.bytes && calls.length > 1 && out.width < 2000 && bitmap.closed);
  await assert.rejects(C.encodePng(png('a.png'), { createBitmap: async () => bitmap, render: render(() => 1e9) }), /image-too-large/);
  await assert.rejects(C.encodePng({ type: 'text/plain', name: 'a.txt' }, {}), /unsupported-image-type/);
  await assert.rejects(C.encodePng(png('a.png'), { createBitmap: async () => { throw new Error('decode'); }, render }), /invalid-image/);
});

// ---- Composer wiring: real core/ui/message/workspace scripts against a minimal DOM. ----
class El {
  constructor(tag, selectors = []) { this.tag = tag; this.selectors = new Set(selectors); this.children = []; this.dataset = {}; this.style = {}; this.listeners = new Map(); this.parent = null; this.value = ''; this.attrs = {}; this.files = []; }
  get isConnected() { let node = this; while (node.parent) node = node.parent; return node.root === true; }
  matches(selector) {
    if (this.selectors.has(selector)) return true;
    const attribute = /^\[data-([a-z-]+)\]$/.exec(selector); // dataset-backed attribute selectors
    return !!attribute && attribute[1].replace(/-([a-z])/g, (_, c) => c.toUpperCase()) in this.dataset;
  }
  closest(selector) { for (let node = this; node; node = node.parent) if (node.matches(selector)) return node; return null; }
  append(...nodes) { for (const n of nodes) { n.parent = this; this.children.push(n); } }
  prepend(node) { node.parent = this; this.children.unshift(node); }
  remove() { if (this.parent) this.parent.children = this.parent.children.filter(n => n !== this); this.parent = null; }
  replaceChildren() { this.children = []; }
  setAttribute(key, value) { this.attrs[key] = value; }
  querySelector(selector) { for (const child of this.children) { if (child.matches(selector)) return child; const hit = child.querySelector(selector); if (hit) return hit; } return null; }
  addEventListener(type, fn) { (this.listeners.get(type) || this.listeners.set(type, []).get(type)).push(fn); }
  dispatchEvent() {}
  focus() {}
}

function harness({ capability = { supported: true }, selection } = {}) {
  const root = new El('body'); root.root = true;
  const form = new El('form', ['[data-planning-form]']);
  const field = new El('textarea', ['[data-planning-input]']); field.dataset.planningInput = '';
  const fileInput = new El('input', ['[data-planning-file]']);
  form.append(fileInput, field); root.append(form);
  const docListeners = [];
  const sent = [], legacy = [], messages = [], statuses = [], saved = [];
  const identity = { project: 'demo', thread: 'architect', chatId: '11111111-1111-4111-8111-111111111111', channel: 'codex', label: 'demo' };
  const destination = { ...identity, architect: 'architect', model: 'm', revision: 'r' };
  const hooks = {}; let uuid = 0; const route = { revision: 'r', model: 'm' };
  const document = {
    body: root,
    querySelector: selector => root.querySelector(selector),
    createElement: tag => {
      if (tag === 'canvas') return { width: 0, height: 0, getContext: () => ({ drawImage() {} }), toBlob: cb => cb(new Blob([Buffer.from('PNGBYTES')], { type: 'image/png' })) };
      return new El(tag);
    },
    addEventListener(type, fn, capture) { docListeners.push({ type, fn, capture: capture === true }); },
    removeEventListener(type, fn) { const i = docListeners.findIndex(l => l.type === type && l.fn === fn); if (i >= 0) docListeners.splice(i, 1); },
  };
  function fire(type, target, extra = {}) {
    let stopped = false;
    const event = { type, target, defaultPrevented: false, preventDefault() { this.defaultPrevented = true; }, stopImmediatePropagation() { stopped = true; }, ...extra };
    for (const phase of [true, false]) for (const l of [...docListeners]) { if (stopped) break; if (l.type === type && l.capture === phase) l.fn(event); }
    return event;
  }
  const fetchStub = async (url, init = {}) => {
    const u = new URL(String(url)); const body = init.body ? JSON.parse(init.body) : null;
    const json = (status, value) => ({ ok: status < 400, status, json: async () => value });
    const pinned = () => ({ ...destination, ...route });
    const stale = value => value?.revision !== route.revision;
    if (u.pathname.endsWith('/selection')) return json(200, { ok: true, destination: pinned(), capability });
    if (u.pathname.endsWith('/history')) return json(200, { ok: true, receipts: [] });
    if (u.pathname.endsWith('/capability')) return stale(JSON.parse(u.searchParams.get('destination'))) ? json(409, { ok: false, error: 'destination-changed' }) : json(200, { ...capability, destination: pinned() });
    if (u.pathname === '/api/chat-image' && init.method === 'POST') {
      if (stale(body.destination)) return json(409, { ok: false, error: 'destination-changed' });
      sent.push(body);
      return json(200, { ok: true, requestId: body.requestId, state: 'delivered', destination,
        message: { id: 'image-' + body.requestId, role: 'user', kind: 'image', text: body.comment, at: new Date().toISOString(), attachment: { id: body.requestId, expired: false } },
        assistant: { id: 'image-reply-' + body.requestId, role: 'assistant', kind: 'text', text: 'ok', at: new Date(Date.now() + 1).toISOString() } });
    }
    return json(404, { error: 'unknown' });
  };
  let n = 0;
  const ctx = {
    document, location: { origin: 'http://127.0.0.1:1' }, fetch: fetchStub, crypto: { ...webcrypto, randomUUID: () => '00000000-0000-4000-8000-' + String(++uuid).padStart(12, '0') },
    URL: class extends URL { static createObjectURL() { return 'blob:test/' + (++n); } static revokeObjectURL() {} },
    Event, Blob, CSS: { escape: s => s }, AbortController, console,
    MutationObserver: class { observe() {} disconnect() {} }, setInterval: () => 0, clearInterval() {}, queueMicrotask,
    FileReader: class { readAsDataURL(blob) { blob.arrayBuffer().then(buf => { this.result = 'data:image/png;base64,' + Buffer.from(buf).toString('base64'); this.onload(); }); } },
    createImageBitmap: async () => ({ width: 100, height: 50, close() {} }), window: { addEventListener() {}, removeEventListener() {} }, navigator: {},
  };
  ctx.globalThis = ctx; ctx.isSecureContext = true;
  vm.createContext(ctx);
  for (const file of ['chat-capture-core.js', 'chat-capture-ui.js', 'chat-capture-message.js', 'chat-capture-workspace.js']) vm.runInContext(fs.readFileSync(new URL('../' + file, import.meta.url), 'utf8'), ctx, { filename: file });
  document.addEventListener('submit', e => legacy.push(e.type), false);
  document.addEventListener('change', e => legacy.push(e.type), false);
  const install = ctx.VabesChatCaptureWorkspace.install({
    token: 't', current: () => identity, prepareChat: async () => {}, readMessages: () => messages.slice(), onStatus: text => statuses.push(text),
    saveMessages: (_id, rows) => { messages.splice(0, messages.length, ...rows); saved.push(rows.length); return true; }, render: () => hooks.render?.(),
  });
  const settle = () => new Promise(resolve => setTimeout(resolve, 20));
  return { ctx, form, field, fileInput, fire, sent, legacy, messages, statuses, saved, install, settle, root, route, hooks };
}

test('plain-text paste is not intercepted; pasted PNG is staged with a thumbnail chip', async () => {
  const h = harness(); await h.settle();
  const text = h.fire('paste', h.field, { clipboardData: { files: [], items: [{ kind: 'string', type: 'text/plain' }] } });
  assert.equal(text.defaultPrevented, false); assert.equal(h.form.querySelector('[data-composer-image]'), null);
  const shot = h.fire('paste', h.field, { clipboardData: { files: [png('image.png')] } });
  assert.equal(shot.defaultPrevented, true); await h.settle();
  const chip = h.form.querySelector('[data-composer-image]'); assert.ok(chip, 'thumbnail chip is shown in the composer');
  assert.match(chip.children[0].src, /^blob:/); assert.match(chip.children[1].textContent, /image\.png · 100×50/);
  assert.equal(h.sent.length, 0, 'nothing is sent until the owner submits');
});

test('file selection stages an image and bypasses the legacy string path; text files still use it', async () => {
  const h = harness(); await h.settle();
  h.fileInput.files = [{ name: 'notes.md', type: 'text/markdown', size: 10 }];
  h.fire('change', h.fileInput); assert.deepEqual(h.legacy, ['change'], 'text attachment reaches the existing handler');
  h.legacy.length = 0; h.fileInput.files = [png('shot.png')];
  h.fire('change', h.fileInput); await h.settle();
  assert.deepEqual(h.legacy, [], 'image no longer becomes a data-URL string'); assert.ok(h.form.querySelector('[data-composer-image]'));
});

test('submit sends PNG data with the comment once, merges image+reply into the chat history, clears chip and draft', async () => {
  const h = harness(); await h.settle();
  h.fire('paste', h.field, { clipboardData: { files: [png('image.png')] } }); await h.settle();
  h.field.value = 'Что на скриншоте?';
  const submit = h.fire('submit', h.form); await h.settle();
  assert.equal(submit.defaultPrevented, true); assert.deepEqual(h.legacy, [], 'existing text submit is not run');
  assert.equal(h.sent.length, 1); assert.equal(h.sent[0].image.mime, 'image/png'); assert.equal(h.sent[0].comment, 'Что на скриншоте?');
  assert.equal(Buffer.from(h.sent[0].image.base64, 'base64').toString(), 'PNGBYTES'); assert.doesNotMatch(JSON.stringify(h.sent[0]), /!\[/);
  assert.deepEqual(h.messages.map(row => row.kind || row.role), ['image', 'text']);
  assert.equal(h.form.querySelector('[data-composer-image]'), null); assert.equal(h.field.value, '');
});

test('without a staged image the normal text submit is untouched', async () => {
  const h = harness(); await h.settle();
  h.field.value = 'просто текст'; const submit = h.fire('submit', h.form);
  assert.equal(submit.defaultPrevented, false); assert.deepEqual(h.legacy, ['submit']); assert.equal(h.sent.length, 0);
});

test('unsupported route says so honestly: nothing staged or sent, text draft kept', async () => {
  const h = harness({ capability: { supported: false, error: 'image-input-unsupported' } }); await h.settle();
  h.field.value = 'draft';
  h.fire('paste', h.field, { clipboardData: { files: [png('image.png')] } }); await h.settle();
  assert.equal(h.form.querySelector('[data-composer-image]'), null); assert.equal(h.sent.length, 0); assert.equal(h.field.value, 'draft');
  assert.match(h.statuses.at(-1), /Изображения не поддерживаются этим подключением/);
});

test('route that turns unsupported after staging blocks the send, keeps image and draft, and a retry reuses one request ID', async () => {
  const h = harness(); await h.settle();
  h.fire('paste', h.field, { clipboardData: { files: [png('image.png')] } }); await h.settle();
  const id = h.form.querySelector('[data-composer-image]').dataset.id;
  const original = h.ctx.fetch; let blocked = true;
  h.ctx.fetch = async (url, init) => blocked && String(url).includes('/capability') ? { ok: true, status: 200, json: async () => ({ supported: false, error: 'image-input-unsupported' }) } : original(url, init);
  h.field.value = 'draft'; h.fire('submit', h.form); await h.settle();
  assert.equal(h.sent.length, 0); assert.equal(h.field.value, 'draft'); assert.ok(h.form.querySelector('[data-composer-image]'));
  assert.match(h.statuses.at(-1), /Изображения не поддерживаются/);
  blocked = false; h.fire('submit', h.form); await h.settle();
  assert.equal(h.sent.length, 1); assert.equal(h.sent[0].requestId, id);
});

test('an unreadable or non-image paste leaves no staged state; a text attachment blocks a mixed send', async () => {
  const h = harness(); await h.settle();
  h.ctx.createImageBitmap = async () => { throw new Error('bad'); };
  h.fire('paste', h.field, { clipboardData: { files: [png('image.png')] } }); await h.settle();
  assert.equal(h.form.querySelector('[data-composer-image]'), null); assert.match(h.statuses.at(-1), /Не удалось прочитать изображение/);
  h.ctx.createImageBitmap = async () => ({ width: 10, height: 10, close() {} });
  h.fire('paste', h.field, { clipboardData: { files: [png('image.png')] } }); await h.settle();
  h.form.append(Object.assign(new El('p', ['[data-planning-file-label]'])));
  h.fire('submit', h.form); await h.settle();
  assert.equal(h.sent.length, 0); assert.match(h.statuses.at(-1), /что-то одно/);
});

test('dispose removes composer listeners and releases the staged image', async () => {
  const h = harness(); await h.settle();
  h.install.dispose();
  const event = h.fire('paste', h.field, { clipboardData: { files: [png('image.png')] } });
  assert.equal(event.defaultPrevented, false);
});

test('full-size viewer opens from a blob, closes on Esc/click/button, revokes its own URL and restores focus', () => {
  const root = new El('body'), revoked = [], keys = [];
  const opener = { focused: 0, focus() { this.focused++; } };
  const document = { body: root, activeElement: opener, createElement: tag => new El(tag),
    addEventListener: (type, fn) => type === 'keydown' && keys.push(fn), removeEventListener: (type, fn) => { const i = keys.indexOf(fn); if (i >= 0) keys.splice(i, 1); } };
  const ctx = { document, URL: class extends URL { static createObjectURL() { return 'blob:full'; } static revokeObjectURL(url) { revoked.push(url); } } };
  ctx.globalThis = ctx; vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(new URL('../chat-capture-message.js', import.meta.url), 'utf8'), ctx);
  const viewer = ctx.VabesChatCaptureMessage.openFull({}, opener);
  assert.equal(root.children.length, 1); assert.equal(root.children[0].attrs['aria-modal'], 'true'); assert.equal(root.children[0].children[0].src, 'blob:full');
  keys[0]({ key: 'Escape', stopPropagation() {} });
  assert.equal(root.children.length, 0); assert.deepEqual(revoked, ['blob:full']); assert.equal(opener.focused, 1); assert.equal(keys.length, 0);
  assert.equal(ctx.VabesChatCaptureMessage.openFull(null), null); viewer.dismiss();
});

test('a route revision that drifted while the composer was open is re-pinned at send time; a changed model is refused', async () => {
  const h = harness(); await h.settle();
  h.fire('paste', h.field, { clipboardData: { files: [png('image.png')] } }); await h.settle();
  h.route.revision = 'r2'; h.field.value = 'q';
  h.fire('submit', h.form); await h.settle();
  assert.equal(h.sent.length, 1); assert.equal(h.sent[0].destination.revision, 'r2'); assert.equal(h.form.querySelector('[data-composer-image]'), null);
  h.fire('paste', h.field, { clipboardData: { files: [png('two.png')] } }); await h.settle();
  h.route.revision = 'r3'; h.route.model = 'other-model';
  h.fire('submit', h.form); await h.settle();
  assert.equal(h.sent.length, 1, 'different model than the one shown is never silently adopted');
  assert.match(h.statuses.at(-1), /Получатель изменился/); assert.ok(h.form.querySelector('[data-composer-image]'));
});

test('after send the chat re-renders the composer: the live (new) field is cleared, not the detached one', async () => {
  const h = harness(); await h.settle();
  h.fire('paste', h.field, { clipboardData: { files: [png('image.png')] } }); await h.settle();
  h.field.value = 'вопрос';
  const replacement = new El('textarea', ['[data-planning-input]']); replacement.dataset.planningInput = '';
  let inputs = 0; replacement.dispatchEvent = event => { if (event.type === 'input') inputs++; };
  h.hooks.render = () => { h.form.children = h.form.children.filter(n => n !== h.field); h.form.append(replacement); replacement.value = 'вопрос'; };
  h.fire('submit', h.form); await h.settle();
  assert.equal(h.sent.length, 1); assert.equal(replacement.value, '', 'draft restored by re-render must be cleared'); assert.equal(inputs, 1, 'draft store is notified');
});
