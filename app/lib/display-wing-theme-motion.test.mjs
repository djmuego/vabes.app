import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const motionPath = new URL('../mascot/theme-motion.js', import.meta.url);
const artPath = new URL('../mascot/theme-art.js', import.meta.url);
const wingBundlePath = new URL('../display-wing-motion.js', import.meta.url);

class FakeNode {
  constructor(ownerDocument, localName = 'div') {
    this.ownerDocument = ownerDocument;
    this.localName = localName;
    this.attributes = new Map();
    this.children = [];
    this.dataset = {};
    this.childNodes = this.children;
  }
  setAttribute(name, value) {
    this.attributes.set(name, String(value));
  }
  getAttribute(name) {
    return this.attributes.get(name) ?? null;
  }
  removeAttribute(name) {
    this.attributes.delete(name);
  }
  append(child) {
    child.parent = this;
    this.children.push(child);
  }
  appendChild(child) {
    return this.append(child), child;
  }
  remove() {
    this.removed = true;
  }
  querySelectorAll(selector) {
    if (selector !== '[data-part]') return [];
    return this.parts ?? [];
  }
}
class FakeDocument {
  hidden = false;
  addEventListener() {}
  createElement(name) {
    const doc = this;
    if (name !== 'template') return new FakeNode(doc);
    const template = { content: {} };
    Object.defineProperty(template, 'innerHTML', {
      set(markup) {
        const svg = new FakeNode(doc, 'svg');
        svg.ownerDocument = doc;
        svg.parts = [];
        for (const match of markup.matchAll(/data-part="([^"]+)"/g)) {
          const node = new FakeNode(doc, 'g');
          node.dataset.part = match[1];
          svg.parts.push(node);
          svg.children.push(node);
        }
        svg.querySelectorAll = (sel) => {
          assert.equal(sel, '[data-part]');
          return svg.parts;
        };
        svg.querySelector = (sel) => {
          const m = /\[data-part="([^"]+)"\]/.exec(sel);
          if (m) return svg.parts.find((p) => p.dataset.part === m[1]) ?? null;
          return null;
        };
        template.content.firstElementChild = svg;
      },
    });
    return template;
  }
  createElementNS(_ns, name) {
    return Object.assign(new FakeNode(this, name), { localName: name });
  }
}

function loadMotionContext() {
  const document = new FakeDocument();
  const context = vm.createContext({
    performance: { now: () => 50_000 },
    document,
    globalThis: {},
  });
  context.globalThis = context;
  vm.runInContext(fs.readFileSync(wingBundlePath, 'utf8'), context);
  vm.runInContext(fs.readFileSync(artPath, 'utf8'), context);
  vm.runInContext(fs.readFileSync(motionPath, 'utf8'), context);
  vm.runInContext(
    'globalThis.VabesHandRig=Object.freeze({install:()=>null,pose:()=>{},markup:s=>s,destroy:()=>{},version:1});',
    context,
  );
  return context;
}

test('Renderer.draw applies wing-screen opacity through production integrate hook', () => {
  const ctx = loadMotionContext();
  const document = ctx.document;
  const container = document.createElement('div');
  container.ownerDocument = document;
  const visual = ctx.VabesDisplayWingMotion.createDisplayWingVisualState();
  const renderer = new ctx.VabesMascotMotion.Renderer(container, 'hologram', {
    displayWingVisual: visual,
  });
  renderer.draw(1, 1 / 60, { workActive: false }, true);
  assert.equal(
    renderer.parts['wing-screen'].getAttribute('opacity'),
    String(ctx.VabesDisplayWingMotion.WING_SCREEN_IDLE_OPACITY),
  );
  renderer.draw(2, 1 / 60, { workActive: true }, true);
  assert.equal(
    renderer.parts['wing-screen'].getAttribute('opacity'),
    String(ctx.VabesDisplayWingMotion.WING_SCREEN_ACTIVE_OPACITY),
  );
  renderer.destroy();
});

test('theme-motion source wires integrateDisplayWingFrame in Renderer.draw', () => {
  const src = fs.readFileSync(motionPath, 'utf8');
  assert.match(src, /integrateDisplayWingFrame/);
  assert.match(src, /displayWingVisual/);
});
