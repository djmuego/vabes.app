import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { buildHomeConsoleArtJs } from '../../tools/embed-home-console.mjs';
import { loadHashedAssetManifest } from './hashed-assets.mjs';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const indexHtml = fs.readFileSync(path.join(root, 'app', 'index.html'), 'utf8');
const assetPath = path.join(root, 'app', 'assets', 'home-console-art.js');

test('home console art is external, hashed, and absent from the home console embed', () => {
  const onDisk = fs.readFileSync(assetPath, 'utf8');
  assert.equal(onDisk, buildHomeConsoleArtJs());
  new vm.Script(onDisk, { filename: 'home-console-art.js' });
  const manifest = loadHashedAssetManifest(path.join(root, 'app'));
  const entry = Object.entries(manifest.entries).find(([, v]) => v.path === 'home-console-art.js');
  assert.ok(entry, 'manifest lists home-console-art.js');
  const url = `/assets/${entry[0]}`;
  assert.match(indexHtml, new RegExp(`<script src="${url.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}"></script>`));
  const blockStart = indexHtml.indexOf('/* VABES_HOME_CONSOLE_START */');
  const blockEnd = indexHtml.indexOf('/* VABES_HOME_CONSOLE_END */');
  const block = indexHtml.slice(blockStart, blockEnd);
  assert.doesNotMatch(block, /globalThis\.VabesConsoleArt\s*=/);
});