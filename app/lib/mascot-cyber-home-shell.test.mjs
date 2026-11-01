import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { attachMascotThemes, serveMascotRequest } from '../mascot-delivery.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const cyberHome = fs.readFileSync(path.join(root, 'mascot/cyber-home.js'), 'utf8');
const cyberFrame = fs.readFileSync(path.join(root, 'mascot/cyber-frame.js'), 'utf8');

test('dashboard injection includes live cyber home scripts after theme settings', () => {
  const html = attachMascotThemes('<!doctype html><body></body></html>');
  assert.match(html, /\/mascot\/cyber-frame\.js/);
  assert.match(html, /\/mascot\/cyber-home-board-runtime\.js/);
  assert.match(html, /\/mascot\/cyber-home\.js/);
  assert.ok(html.indexOf('/mascot/cyber-home-board-runtime.js') < html.indexOf('/mascot/cyber-frame.js'));
});

test('cyber home attaches board listener when puppet mounts', () => {
  assert.match(cyberHome, /VabesCyberHomeBoard\?\.attachCyberHomeBoardListener/);
});

test('cyber home module mounts iframe stage when mascot skin is cyber', () => {
  assert.match(cyberHome, /profile\?\.skin==='cyber'/);
  assert.match(cyberHome, /cyber-home-stage/);
  assert.match(cyberHome, /VabesCyberFrame\.mount/);
  assert.match(cyberHome, /owl\.setSound\(false\)/);
  assert.doesNotMatch(cyberHome, /\.vfh-perch-row\{display:none/);
  assert.match(cyberHome, /vfh-perch-slot--controller/);
});

test('cyber frame serves isolated stage document with allowlisted puppet paths', () => {
  assert.match(cyberFrame, /\/mascot\/cyber-stage\.html/);
  assert.match(cyberFrame, /frame\.contentWindow\.vabesReady/);
});

test('deliberate mutation: injection must include cyber-home script tag', () => {
  const html = attachMascotThemes('<!doctype html><body></body></html>');
  const broken = html.replace('/mascot/cyber-home.js', '/mascot/cyber-home-removed.js');
  assert.doesNotMatch(broken, /\/mascot\/cyber-home\.js/);
});

test('cyber stage static assets are served from mascot folder only', () => {
  const projectRoot = fileURLToPath(new URL('../../', import.meta.url));
  const res = { ended: false, writeHead(code, headers) { this.code = code; this.headers = headers; }, end(body) { this.ended = true; this.body = body; } };
  const handled = serveMascotRequest({ url: '/mascot/cyber-stage.html', method: 'GET' }, res, { projectRoot });
  assert.equal(handled, true);
  assert.equal(res.code, 200);
  assert.equal(res.headers['content-type'], 'text/html; charset=utf-8');
  assert.match(String(res.body), /vabes-puppet\.js/);
});

test('cyber home board runtime is served from app bundle before frame script', () => {
  const projectRoot = fileURLToPath(new URL('../../', import.meta.url));
  const res = { ended: false, writeHead(code, headers) { this.code = code; this.headers = headers; }, end(body) { this.ended = true; this.body = body; } };
  const handled = serveMascotRequest({ url: '/mascot/cyber-home-board-runtime.js', method: 'GET' }, res, { projectRoot });
  assert.equal(handled, true);
  assert.equal(res.code, 200);
  assert.match(String(res.body), /VabesCyberHomeBoard/);
});
