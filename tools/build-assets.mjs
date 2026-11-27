import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { contentTypeForExt, shortFileHash } from '../app/lib/hashed-assets.mjs';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const assetsDir = path.join(root, 'app', 'assets');
const manifestPath = path.join(assetsDir, 'manifest.json');

function walk(dir, out = []) {
  for (const name of fs.readdirSync(dir)) {
    const full = path.join(dir, name);
    const rel = path.relative(assetsDir, full);
    if (rel === 'manifest.json') continue;
    const stat = fs.lstatSync(full);
    if (stat.isDirectory()) walk(full, out);
    else if (stat.isFile() && !stat.isSymbolicLink()) out.push(rel.split(path.sep).join('/'));
  }
  return out;
}

function logicalName(relPath) {
  const base = path.basename(relPath);
  const dot = base.lastIndexOf('.');
  const stem = dot > 0 ? base.slice(0, dot) : base;
  const parent = path.dirname(relPath);
  if (parent === '.') return stem;
  const prefix = parent.split(/[\\/]/).filter(Boolean).join('-');
  return `${prefix}-${stem}`;
}

if (!fs.existsSync(assetsDir)) fs.mkdirSync(assetsDir, { recursive: true });

const entries = {};
for (const rel of walk(assetsDir)) {
  const file = path.join(assetsDir, rel);
  const bytes = fs.readFileSync(file);
  const ext = rel.includes('.') ? rel.split('.').pop() : 'bin';
  const hash = shortFileHash(bytes);
  const name = logicalName(rel);
  const key = `${name}.${hash}.${ext}`;
  entries[key] = { path: rel, type: contentTypeForExt(ext) };
}

const manifest = { entries };
fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2) + '\n', 'utf8');
console.log(JSON.stringify({ manifest: 'app/assets/manifest.json', files: Object.keys(entries).length }));