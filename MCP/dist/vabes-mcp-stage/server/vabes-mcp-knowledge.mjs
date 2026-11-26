import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const DEFAULT_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const ROOTS = ['.business', 'plans', 'docs', 'Obsidian'];
const MAX_FILES = 1500;
const MAX_FILE_BYTES = 256 * 1024;

function allowedRoots(root) {
  return ROOTS.map((part) => path.join(root, part)).filter((part) => fs.existsSync(part));
}

function inside(file, dir) {
  const relative = path.relative(dir, file);
  return relative && relative !== '..' && !relative.startsWith(`..${path.sep}`) && !path.isAbsolute(relative);
}

function listMarkdown(dir, files, limit) {
  if (files.length >= limit) return;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (files.length >= limit) break;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) listMarkdown(full, files, limit);
    else if (entry.isFile() && entry.name.toLowerCase().endsWith('.md')) files.push(full);
  }
}

/** Read only documented knowledge roots, with real-path checks against traversal and symlinks. */
export function readKnowledge(relativePath, { root = DEFAULT_ROOT } = {}) {
  if (typeof relativePath !== 'string' || !relativePath || path.isAbsolute(relativePath) || relativePath.includes('\0')) {
    throw new Error('Invalid knowledge path');
  }
  const absolute = path.resolve(root, relativePath);
  if (!absolute.toLowerCase().endsWith('.md')) throw new Error('Markdown only');
  const real = fs.realpathSync(absolute);
  if (!allowedRoots(root).some((dir) => inside(real, fs.realpathSync(dir)))) {
    throw new Error('Knowledge path is outside allowed roots');
  }
  if (fs.statSync(real).size > MAX_FILE_BYTES) throw new Error('Knowledge file is too large');
  return { path: path.relative(root, real).replaceAll('\\', '/'), text: fs.readFileSync(real, 'utf8').slice(0, 20000) };
}

/** Bounded plain-text search across Vabes documentation. */
export function searchKnowledge(query, { root = DEFAULT_ROOT } = {}) {
  if (typeof query !== 'string' || query.trim().length < 2 || query.length > 120) {
    throw new Error('Search query must contain 2–120 characters');
  }
  const terms = query.toLocaleLowerCase('ru').trim().split(/\s+/u).filter(Boolean);
  const files = [];
  for (const dir of allowedRoots(root)) listMarkdown(dir, files, MAX_FILES);
  const results = [];
  for (const file of files) {
    if (fs.statSync(file).size > MAX_FILE_BYTES) continue;
    const content = fs.readFileSync(file, 'utf8');
    const lower = content.toLocaleLowerCase('ru');
    const positions = terms.map((term) => lower.indexOf(term));
    if (positions.some((pos) => pos < 0)) continue;
    const pos = Math.min(...positions);
    const line = content.slice(0, pos).split('\n').length;
    const snippet = content.slice(Math.max(0, pos - 100), Math.min(content.length, pos + 240)).replace(/\s+/gu, ' ').trim();
    results.push({
      path: path.relative(root, file).replaceAll('\\', '/'),
      line,
      snippet,
      score: terms.reduce((score, term) => score + lower.split(term).length - 1, 0),
    });
  }
  results.sort((a, b) => b.score - a.score || a.path.localeCompare(b.path));
  return { query, searchedFiles: files.length, results: results.slice(0, 8).map(({ score, ...item }) => item) };
}
