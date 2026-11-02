/** Builds browser IIFE from app/lib/home-map-zoom.mjs for flow-home. */
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const srcPath = path.join(root, 'app', 'lib', 'home-map-zoom.mjs');
const outPath = path.join(root, 'app', 'home-map-zoom.js');

const body = fs
  .readFileSync(srcPath, 'utf8')
  .replace(/^import .+;\n/gm, '')
  .replace(/^export /gm, '');

const mountBlock = `
function mountMapZoom(stage, { viewport, actions } = {}) {
  if (!stage || !viewport || !actions) return null;
  const doc = stage.ownerDocument, win = doc.defaultView || globalThis;
  const style = doc.createElement('style');
  style.textContent = \`
.vfh-workspace-viewport{position:relative;background:#030507}
.vfh-map-grid{position:absolute;inset:0;z-index:0;pointer-events:none;border-radius:inherit;background-image:linear-gradient(#b6a87830 1px,transparent 1px),linear-gradient(90deg,#b6a87830 1px,transparent 1px),linear-gradient(#8ab7cf16 1px,transparent 1px),linear-gradient(90deg,#8ab7cf16 1px,transparent 1px);background-size:64px 64px,64px 64px,16px 16px,16px 16px;mask-image:radial-gradient(ellipse at 50% 46%,#000b 18%,#0008 70%,transparent 100%)}
.vfh-map-zoom{display:inline-flex;align-items:center;gap:2px;margin-top:9px;padding:3px;border:1px solid #b5a47366;border-radius:10px;background:#1b1e1c;color:#e9dec6;white-space:nowrap}
.vfh-map-zoom:before{content:'МАСШТАБ КАРТЫ';padding:0 7px;color:#bcae8b;font:600 9px Inter,'Segoe UI',sans-serif;letter-spacing:.08em}
.vfh-map-zoom button{min-width:28px;height:27px;padding:0 6px;border:0;border-radius:6px;background:transparent;color:inherit;font:600 14px Inter,'Segoe UI',sans-serif;cursor:pointer}
.vfh-map-zoom button:hover{background:#d5bb7d22}.vfh-map-zoom button:focus-visible{outline:2px solid #dec38a;outline-offset:1px}.vfh-map-zoom button:disabled{opacity:.35;cursor:default}
.vfh-map-zoom [data-map-zoom-reset]{min-width:48px;font:600 10px Inter,'Segoe UI',sans-serif;font-variant-numeric:tabular-nums}
@media(max-width:650px){.vfh-map-zoom{margin-top:7px}}
\`;
  doc.head.append(style);
  const grid = doc.createElement('div'); grid.className = 'vfh-map-grid'; grid.setAttribute('aria-hidden', 'true'); stage.append(grid);
  const controls = doc.createElement('div'); controls.className = 'vfh-map-zoom'; controls.setAttribute('role', 'group'); controls.setAttribute('aria-label', 'Масштаб карты');
  const button = (label, title, action) => { const el = doc.createElement('button'); el.type = 'button'; el.textContent = label; el.title = title; el.setAttribute('aria-label', title); el.addEventListener('click', action); controls.append(el); return el; };
  const minus = button('−', 'Отдалить карту', () => setZoom(zoom - MAP_ZOOM_STEP));
  const reset = button('100%', 'Вернуть масштаб карты 100%', () => setZoom(1)); reset.dataset.mapZoomReset = '';
  const plus = button('+', 'Приблизить карту', () => setZoom(zoom + MAP_ZOOM_STEP));
  (actions.previousElementSibling || actions).append(controls);
  let zoom = 1;
  try { zoom = roundMapZoom(win.localStorage?.getItem(MAP_ZOOM_STORAGE_KEY) || 1); } catch {}
  function setZoom(value, anchor) {
    const next = roundMapZoom(value), previous = zoom;
    if (next === previous && stage.dataset.mapZoom) return next;
    const bounds = viewport.getBoundingClientRect();
    const focusX = anchor?.x ?? bounds.left + bounds.width / 2;
    const offsetX = Math.max(0, Math.min(bounds.width, focusX - bounds.left));
    const scroll = computeMapZoomScroll({
      zoom: next,
      previousZoom: previous,
      viewportWidth: bounds.width,
      viewportHeight: bounds.height,
      scrollLeft: viewport.scrollLeft,
      scrollTop: viewport.scrollTop,
      focusOffsetX: offsetX,
    });
    zoom = next;
    const styleTx = mapZoomTransformStyle(next);
    stage.dataset.mapZoom = styleTx.datasetZoom;
    stage.style.transformOrigin = styleTx.transformOrigin;
    stage.style.transform = styleTx.transform;
    reset.textContent = \`\${Math.round(next * 100)}%\`;
    minus.disabled = next <= MAP_ZOOM_MIN; plus.disabled = next >= MAP_ZOOM_MAX;
    try { win.localStorage?.setItem(MAP_ZOOM_STORAGE_KEY, String(next)); } catch {}
    win.requestAnimationFrame?.(() => {
      if (!stage.isConnected) return;
      viewport.scrollLeft = scroll.scrollLeft;
      viewport.scrollTop = scroll.scrollTop;
      viewport.dispatchEvent(new CustomEvent('vabes:home-map-zoom', { detail: { zoom: next }, bubbles: true }));
    });
    return next;
  }
  function wheel(event) {
    if (!event.ctrlKey && !event.altKey) return;
    event.preventDefault();
    setZoom(zoom * Math.exp(-event.deltaY * 0.003), { x: event.clientX });
  }
  function keydown(event) {
    if (event.target !== viewport || event.ctrlKey || event.metaKey || event.altKey) return;
    if (event.key === '+' || event.key === '=') { event.preventDefault(); setZoom(zoom + MAP_ZOOM_STEP); }
    else if (event.key === '-') { event.preventDefault(); setZoom(zoom - MAP_ZOOM_STEP); }
    else if (event.key === '0') { event.preventDefault(); setZoom(1); }
  }
  viewport.addEventListener('wheel', wheel, { passive: false });
  viewport.addEventListener('keydown', keydown);
  setZoom(zoom);
  return {
    get zoom() { return zoom; },
    setZoom,
    destroy() {
      viewport.removeEventListener('wheel', wheel);
      viewport.removeEventListener('keydown', keydown);
      controls.remove(); grid.remove(); style.remove();
      stage.style.transform = ''; stage.style.transformOrigin = ''; delete stage.dataset.mapZoom;
    },
  };
}
`;

const iife = `/* Generated by tools/build-home-map-zoom.mjs — do not edit by hand. */
(() => {
'use strict';
if (globalThis.VabesHomeMapZoom) return;
${body}
${mountBlock}
globalThis.VabesHomeMapZoom = Object.freeze({ mount: mountMapZoom, clampMapZoom, roundMapZoom, computeMapZoomScroll, mapZoomTransformStyle, MAP_ZOOM_MIN, MAP_ZOOM_MAX, MAP_ZOOM_STEP, MAP_ZOOM_STORAGE_KEY, MAP_ZOOM_LAYOUT_EVENT: 'vabes:home-map-zoom' });
})();
`;

fs.writeFileSync(outPath, iife, 'utf8');
console.log('Wrote app/home-map-zoom.js');
