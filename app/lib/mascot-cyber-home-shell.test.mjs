import test from 'node:test';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { attachMascotThemes, serveMascotRequest } from '../mascot-delivery.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const cyberHome = fs.readFileSync(path.join(root, 'mascot/cyber-home.js'), 'utf8');
const cyberFrame = fs.readFileSync(path.join(root, 'mascot/cyber-frame.js'), 'utf8');

test('dashboard injection no longer starts or downloads the retired cyber experiment', () => {
  const html = attachMascotThemes('<!doctype html><body></body></html>');
  assert.match(html, /\/mascot\/theme-settings\.js/);
  assert.doesNotMatch(html, /\/mascot\/cyber/);
});

test('compatibility URL only removes stale experimental hosts and never mounts a puppet', () => {
  const nodes=[{removed:false,remove(){this.removed=true;}}],roots=[{dataset:{cyber:'true'}}];
  const effects=[];
  vm.runInNewContext(cyberHome,{document:{querySelectorAll(selector){return selector==='.cyber-home-stage'?nodes:roots;}},
    VabesCyberFrame:{mount(){effects.push('mount');}},fetch(){effects.push('fetch');},setInterval(){effects.push('timer');}});
  assert.equal(nodes[0].removed,true);assert.equal(roots[0].dataset.cyber,'false');assert.deepEqual(effects,[]);
});

test('archive frame remains isolated and available for explicit historical inspection', () => {
  assert.match(cyberFrame, /\/mascot\/cyber-stage\.html/);
  assert.match(cyberFrame, /frame\.contentWindow\.vabesReady/);
});

test('cyber stage static assets are served from mascot folder only', () => {
  const projectRoot = fileURLToPath(new URL('../../', import.meta.url));
  const res = { ended: false, writeHead(code, headers) { this.code = code; this.headers = headers; }, end(body) { this.ended = true; this.body = body; } };
  const handled = serveMascotRequest({ url: '/mascot/cyber-stage.html', method: 'GET' }, res, { projectRoot });
  assert.equal(handled, true);
  assert.equal(res.code, 200);
  assert.equal(res.headers['content-type'], 'text/html; charset=utf-8');
  assert.match(String(res.body), /Экспериментальный герой снят/);
  assert.doesNotMatch(String(res.body), /vabes-puppet\.js/);
});

test('archived board runtime remains available without being injected', () => {
  const projectRoot = fileURLToPath(new URL('../../', import.meta.url));
  const res = { ended: false, writeHead(code, headers) { this.code = code; this.headers = headers; }, end(body) { this.ended = true; this.body = body; } };
  const handled = serveMascotRequest({ url: '/mascot/cyber-home-board-runtime.js', method: 'GET' }, res, { projectRoot });
  assert.equal(handled, true);
  assert.equal(res.code, 200);
  assert.match(String(res.body), /VabesCyberHomeBoard/);
});
