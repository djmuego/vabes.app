import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'fs';
import path from 'path';
import vm from 'node:vm';
import { fileURLToPath } from 'url';
import { embedChatsHub } from '../../tools/build-chats-hub.mjs';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const markerStart = '<!-- VABES_CHATS_HUB_START -->';
const markerEnd = '<!-- VABES_CHATS_HUB_END -->';
const htmlPath = path.join(root, 'app', 'index.html');
const tmpDir = path.join(root, '.tmp', 'chats-hub-reconcile');
const tmpHtml = path.join(tmpDir, 'index-parity.html');

function embedSlice(html) {
  const i0 = html.indexOf(markerStart);
  const i1 = html.indexOf(markerEnd);
  assert.ok(i0 >= 0 && i1 > i0, 'chats hub markers missing');
  return html.slice(i0, i1 + markerEnd.length);
}

function classicScriptsFromBlock(block) {
  return [...block.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi)]
    .map((m) => m[1].trim())
    .filter(Boolean);
}

function compileBlockScripts(block) {
  let n = 0;
  for (const body of classicScriptsFromBlock(block)) {
    new vm.Script(body, { filename: `chats-hub-embed-${++n}.js` });
  }
  assert.ok(n > 0, 'chats hub embed must include at least one classic script');
}

test('build-chats-hub matches live embed byte-for-byte on a temp index copy', () => {
  fs.mkdirSync(tmpDir, { recursive: true });
  const liveEmbed = embedSlice(fs.readFileSync(htmlPath, 'utf8'));
  fs.copyFileSync(htmlPath, tmpHtml);
  embedChatsHub({ root, htmlPath: tmpHtml, write: true });
  const rebuiltEmbed = embedSlice(fs.readFileSync(tmpHtml, 'utf8'));
  assert.equal(rebuiltEmbed, liveEmbed);
  compileBlockScripts(rebuiltEmbed);
});