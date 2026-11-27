import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const html = fs.readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), '../index.html'), 'utf8');
const start = html.indexOf("const CALL_VOICE_PROVIDERS=");
assert.ok(start >= 0, 'call voice block');
const end = html.indexOf('function renderSoundBankSettings', start);
assert.ok(end > start);
const slice = html.slice(start, end);

function runSyncCallVoiceProviderControl(D, LANG = 'ru') {
  let providerRow = null;
  const document = {
    createElement(tag) {
      const node = {
        tagName: String(tag || '').toUpperCase(),
        className: '',
        children: [],
        dataset: {},
        disabled: false,
        textContent: '',
        value: '',
        id: '',
        attributes: {},
        listeners: {},
        append(...items) { this.children.push(...items); },
        after() {},
        addEventListener(name, fn) { this.listeners[name] = fn; },
        setAttribute(name, value) { this.attributes[name] = value; },
        querySelector(sel) {
          if (this.tagName === 'SELECT' && sel === 'option[value="local"]') {
            return this.children.find((child) => child.value === 'local') || null;
          }
          if (sel === 'select') return this.children.find((child) => child.tagName === 'SELECT') || null;
          if (sel === 'option[value="local"]') {
            const select = this.children.find((child) => child.tagName === 'SELECT');
            return select?.children.find((child) => child.value === 'local') || null;
          }
          return null;
        },
      };
      if (node.tagName === 'LABEL') providerRow = node;
      return node;
    },
    dispatchEvent() {},
  };
  const root = {
    querySelector(sel) {
      if (sel === '[data-call-voice-provider]') return providerRow;
      if (sel === '.sound-master') return { after(node) { providerRow = node; } };
      return null;
    },
  };
  vm.runInNewContext(`${slice}\nsyncCallVoiceProviderControl();`, {
    D,
    LANG,
    $: (id) => (id === 'settings-panel-sounds' ? root : null),
    fetch: async () => ({ json: async () => ({ ok: true, owl: { voice: { provider: 'local' } } }) }),
    document,
    CustomEvent: class { constructor(_name, detail) { this.detail = detail.detail; } },
  });
  const select = providerRow?.querySelector('select');
  const localOpt = select?.querySelector('option[value="local"]');
  return { select, localOpt };
}

test('call voice provider select keeps stored local when Piper is not ready', () => {
  const { select, localOpt } = runSyncCallVoiceProviderControl({
    owl: { voice: { provider: 'local' } },
    voiceLocal: { tts: 'unconfigured' },
  });
  assert.ok(select);
  assert.ok(localOpt);
  assert.equal(localOpt.disabled, true);
  assert.match(localOpt.textContent, /не установлено|not installed/);
  assert.equal(select.value, 'local');
});

test('local option is available when voiceLocal.tts is ready', () => {
  const { select, localOpt } = runSyncCallVoiceProviderControl({
    owl: { voice: { provider: 'auto' } },
    voiceLocal: { tts: 'ready' },
  });
  assert.ok(localOpt);
  assert.equal(localOpt.disabled, false);
  assert.match(localOpt.textContent, /Piper/);
  assert.equal(select.value, 'auto');
});