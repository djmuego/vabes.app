import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const indexHtml = fs.readFileSync(path.join(root, 'app', 'index.html'), 'utf8');
const embedTool = fs.readFileSync(path.join(root, 'tools', 'embed-home-console.mjs'), 'utf8');

function homeConsoleBlock(html) {
  const start = html.indexOf('/* VABES_HOME_CONSOLE_START */');
  const end = html.indexOf('/* VABES_HOME_CONSOLE_END */');
  assert.ok(start >= 0 && end > start, 'embedded home console markers missing');
  return html.slice(start, end);
}

test('served index embeds W94 four-perch API before flow-home in home bundle', () => {
  const block = homeConsoleBlock(indexHtml);
  assert.match(block, /globalThis\.VabesHomeFourPerches\s*=\s*Object\.freeze/);
  assert.match(block, /layoutFourHomePerches/);
  const fourIdx = indexHtml.indexOf('globalThis.VabesHomeFourPerches = Object.freeze');
  const flowIdx = indexHtml.indexOf('globalThis.VabesFlowHome = Object.freeze({derive, mount});');
  assert.ok(fourIdx > 0 && flowIdx > fourIdx, 'four-perch helper must precede flow-home export');
});

test('served index embeds W94 idle scheduler and atom motif in home bundle', () => {
  const block = homeConsoleBlock(indexHtml);
  assert.match(block, /VabesHomeOwlIdleScheduler/);
  assert.match(block, /VabesHomeAtomMotif/);
  assert.match(block, /VabesHomeLinkPath/);
  assert.match(block, /chooseRoutePoints/);
  assert.match(block, /createHomeOwlIdleScheduler/);
  assert.match(block, /computeAtomRotorTransforms/);
  assert.match(block, /VabesHomeMapZoom/);
  assert.match(block, /mountMapZoom|mount:\s*mountMapZoom/);
});

test('served index preserves sidebar metrics and batch control shell', () => {
  assert.match(indexHtml, /id="sidebarSystemMetrics"/);
  assert.match(indexHtml, /const BATCH_UI=\(\(\)=>/);
  assert.match(indexHtml, /data-batch-controls/);
});

test('embed-home-console source order includes link-path before link-anim and flow-home', () => {
  const pathIdx = embedTool.indexOf('home-link-path.js');
  const animIdx = embedTool.indexOf('home-link-anim.js');
  const flowIdx = embedTool.lastIndexOf('app/flow-home.js');
  assert.ok(pathIdx > 0 && animIdx > pathIdx && flowIdx > animIdx);
});

test('embed-home-console source order matches four-perch, idle and atom before flow-home', () => {
  const fourIdx = embedTool.indexOf('home-four-perches-ui.js');
  const idleIdx = embedTool.indexOf('home-owl-idle-scheduler.js');
  const atomIdx = embedTool.indexOf('home-atom-motif.js');
  const flowIdx = embedTool.lastIndexOf('app/flow-home.js');
  assert.ok(fourIdx > 0 && idleIdx > fourIdx && atomIdx > idleIdx && flowIdx > atomIdx);
});

test('mutation guard: missing four-perch UI in embed list fails order assert', () => {
  const stripped = embedTool.replace("'app/home-four-perches-ui.js',", '');
  const fourIdx = stripped.indexOf('home-four-perches-ui.js');
  assert.equal(fourIdx, -1);
  const idleIdx = stripped.indexOf('home-owl-idle-scheduler.js');
  const atomIdx = stripped.indexOf('home-atom-motif.js');
  const flowIdx = stripped.lastIndexOf('app/flow-home.js');
  assert.throws(() => {
    assert.ok(fourIdx > 0 && idleIdx > fourIdx && atomIdx > idleIdx && flowIdx > atomIdx);
  });
});
