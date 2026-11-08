import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const root = fileURLToPath(new URL('../dist/', import.meta.url));
const origin = 'https://vabes.app';
const pages = fs.readdirSync(root, {recursive: true}).filter(name => name.endsWith('.html'));
if (!pages.length) throw new Error('Build site-v2 before checking links');
const errors = new Set();
const documents = new Map();
let checked = 0;
function read(file) {
 if (!documents.has(file)) documents.set(file, fs.readFileSync(file, 'utf8'));
 return documents.get(file);
}

for (const page of pages) {
 const base = new URL(page.replaceAll(path.sep, '/'), origin);
 for (const match of read(path.join(root, page)).matchAll(/\s(?:href|src|poster)=(?:"([^"]*)"|'([^']*)')/gi)) {
  const value = (match[1] ?? match[2]).replaceAll('&amp;', '&');
  try {
   const target = new URL(value, base);
   if (target.origin !== origin) continue;
   checked++;
   const filePath = path.resolve(root, '.' + decodeURIComponent(target.pathname));
   const relative = path.relative(root, filePath);
   if (relative.startsWith('..') || path.isAbsolute(relative)) throw new Error('outside site');
   const file = fs.statSync(filePath).isDirectory() ? path.join(filePath, 'index.html') : filePath;
   if (!fs.statSync(file).isFile()) throw new Error('missing file');
   if (target.hash && file.endsWith('.html')) {
    const id = decodeURIComponent(target.hash.slice(1));
    if (![...read(file).matchAll(/\s(?:id|name)=["']([^"']+)["']/gi)].some(item => item[1] === id)) throw new Error('missing anchor');
   }
  } catch (error) {
   errors.add(page + ' → ' + value + ' (' + error.message + ')');
  }
 }
}
console.log(JSON.stringify({pages: pages.length, links: checked, errors: [...errors]}, null, 2));
if (errors.size) process.exitCode = 1;
