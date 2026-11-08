/** Project «merge to main» panel — safe previews and bounded cleanup (no blind git push). */

import fs from 'node:fs';
import path from 'node:path';

const defaultExists = (p) => {
  try {
    return fs.existsSync(p);
  } catch {
    return false;
  }
};

/** @typedef {{ id: string, rel: string, labelRu: string, labelEn: string }} CleanupTargetDef */

export const CLEANUP_TARGET_DEFS = Object.freeze([
  { id: 'worktrees', rel: '.worktrees', labelRu: 'Рабочие копии агентов (.worktrees)', labelEn: 'Agent worktrees (.worktrees)' },
  { id: 'worktrees_legacy', rel: 'worktrees', labelRu: 'Старые worktrees без точки', labelEn: 'Legacy worktrees folder' },
  { id: 'to_delete', rel: '_to_delete', labelRu: 'Корзина _to_delete', labelEn: '_to_delete staging' },
  { id: 'tmp', rel: '.tmp', labelRu: 'Временные файлы .tmp', labelEn: 'Temporary .tmp' },
]);

const PROTECTED_TOP = new Set(['.git', 'node_modules', '.dispatch', 'Obsidian', 'app', 'widget']);

/**
 * @param {string} projectRoot
 * @param {{ readdirSync?: typeof import('node:fs').readdirSync, statSync?: typeof import('node:fs').statSync, lstatSync?: typeof import('node:fs').lstatSync }} [io]
 */
export function scanCleanupTargets(projectRoot, io = {}) {
  const readdir = io.readdirSync || (() => []);
  const stat = io.statSync || (() => null);
  const lstat = io.lstatSync || stat;
  const root = path.resolve(projectRoot);
  const items = [];

  for (const def of CLEANUP_TARGET_DEFS) {
    const abs = path.join(root, def.rel);
    let st = null;
    try {
      st = lstat(abs);
    } catch {
      continue;
    }
    if (!st?.isDirectory()) continue;
    const bytes = dirTreeBytes(abs, { readdirSync: readdir, statSync: stat, lstatSync: lstat });
    const childCount = countChildren(abs, readdir);
    items.push({
      id: def.id,
      rel: def.rel,
      labelRu: def.labelRu,
      labelEn: def.labelEn,
      bytes,
      childCount,
    });
  }

  const worktreeModules = scanWorktreeNodeModules(root, { readdirSync: readdir, statSync: stat, lstatSync: lstat });
  if (worktreeModules.bytes > 0) {
    items.push({
      id: 'worktree_node_modules',
      rel: '.worktrees/**/node_modules',
      labelRu: 'node_modules внутри .worktrees',
      labelEn: 'node_modules inside .worktrees',
      bytes: worktreeModules.bytes,
      childCount: worktreeModules.count,
    });
  }

  const totalBytes = items.reduce((s, i) => s + (i.bytes || 0), 0);
  return { items, totalBytes };
}

/**
 * @param {string} dir
 * @param {{ readdirSync: Function, statSync: Function, lstatSync: Function }} io
 */
function dirTreeBytes(dir, io) {
  let total = 0;
  let entries;
  try {
    entries = io.readdirSync(dir, { withFileTypes: true });
  } catch {
    return 0;
  }
  for (const ent of entries) {
    const p = path.join(dir, ent.name);
  try {
      const st = ent.isSymbolicLink?.() ? io.lstatSync(p) : io.statSync(p);
      if (st.isDirectory()) total += dirTreeBytes(p, io);
      else if (st.isFile()) total += st.size;
    } catch {
      /* skip locked */
    }
  }
  return total;
}

function countChildren(dir, readdir) {
  try {
    return readdir(dir).length;
  } catch {
    return 0;
  }
}

/**
 * @param {string} projectRoot
 * @param {{ readdirSync: Function, statSync: Function, lstatSync: Function }} io
 */
function scanWorktreeNodeModules(projectRoot, io) {
  const wt = path.join(projectRoot, '.worktrees');
  let bytes = 0;
  let count = 0;
  let roots;
  try {
    roots = io.readdirSync(wt, { withFileTypes: true }).filter((d) => d.isDirectory());
  } catch {
    return { bytes: 0, count: 0 };
  }
  for (const d of roots) {
    const nm = path.join(wt, d.name, 'node_modules');
    try {
      if (!io.statSync(nm).isDirectory()) continue;
      bytes += dirTreeBytes(nm, io);
      count += 1;
    } catch {
      /* */
    }
  }
  return { bytes, count };
}

/**
 * @param {number} bytes
 * @param {'ru' | 'en'} [language]
 */
export function formatBytesShort(bytes, language = 'ru') {
  const n = Number(bytes) || 0;
  if (n < 1024) return `${n} B`;
  const kb = n / 1024;
  if (kb < 1024) return language === 'en' ? `${kb.toFixed(1)} KB` : `${kb.toFixed(1)} КБ`;
  const mb = kb / 1024;
  if (mb < 1024) return language === 'en' ? `${mb.toFixed(1)} MB` : `${mb.toFixed(1)} МБ`;
  const gb = mb / 1024;
  return language === 'en' ? `${gb.toFixed(2)} GB` : `${gb.toFixed(2)} ГБ`;
}

/**
 * @param {string} projectRoot
 * @param {{ dryRun?: boolean, includeNodeModules?: boolean, rmSync?: Function, readdirSync?: Function, statSync?: Function, lstatSync?: Function }} [opts]
 */
export function runProjectCleanup(projectRoot, opts = {}) {
  const dryRun = opts.dryRun !== false;
  const includeNm = opts.includeNodeModules === true;
  const rm = opts.rmSync;
  const io = {
    readdirSync: opts.readdirSync,
    statSync: opts.statSync,
    lstatSync: opts.lstatSync,
  };
  const root = path.resolve(projectRoot);
  const removed = [];
  const skipped = [];

  for (const def of CLEANUP_TARGET_DEFS) {
    if (PROTECTED_TOP.has(def.rel)) continue;
    const abs = path.join(root, def.rel);
    const result = removeTreeEntry(abs, dryRun, rm, skipped);
    if (result) removed.push({ ...result, kind: def.id, rel: def.rel });
  }

  if (includeNm) {
    const wt = path.join(root, '.worktrees');
    let dirs;
    try {
      dirs = io.readdirSync?.(wt, { withFileTypes: true }).filter((d) => d.isDirectory()) || [];
    } catch {
      dirs = [];
    }
    for (const d of dirs) {
      const nm = path.join(wt, d.name, 'node_modules');
      const result = removeTreeEntry(nm, dryRun, rm, skipped);
      if (result) removed.push({ ...result, kind: 'worktree_node_modules', rel: path.relative(root, nm) });
    }
  }

  const after = scanCleanupTargets(root, io);
  return { dryRun, removed, skipped, remainingBytes: after.totalBytes };
}

/**
 * @param {string} abs
 * @param {boolean} dryRun
 * @param {Function | undefined} rmSync
 * @param {unknown[]} skipped
 */
function removeTreeEntry(abs, dryRun, rmSync, skipped) {
  try {
    if (!abs || PROTECTED_TOP.has(path.basename(abs))) {
      skipped.push({ path: abs, reason: 'protected' });
      return null;
    }
    if (dryRun || !rmSync) return { path: abs, dryRun: true };
    rmSync(abs, { recursive: true, force: true, maxRetries: 2 });
    return { path: abs, dryRun: false };
  } catch (e) {
    skipped.push({ path: abs, reason: String(e?.message || e) });
    return null;
  }
}

/**
 * @param {string} projectRoot
 * @param {{ existsSync?: Function, readFileSync?: Function }} [io]
 */
export function resolveLocalBuildCommand(projectRoot, io = {}) {
  const exists = io.existsSync || defaultExists;
  const root = path.resolve(projectRoot);
  const widget = path.join(root, 'widget', 'build-widget.ps1');
  if (!exists(widget)) return null;
  return {
    kind: 'widget-local',
    argv: ['powershell', '-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', widget],
    cwd: root,
  };
}

/**
 * @param {string} projectRoot
 * @param {{ existsSync?: Function, readFileSync?: Function }} [io]
 */
export function resolveBuildCommand(projectRoot, io = {}) {
  const exists = io.existsSync || defaultExists;
  const readFile = io.readFileSync || ((p) => fs.readFileSync(p, 'utf8'));
  const root = path.resolve(projectRoot);
  const local = resolveLocalBuildCommand(root, io);
  if (local) return local;
  const pkgPath = path.join(root, 'package.json');
  if (exists(pkgPath)) {
    try {
      const pkg = JSON.parse(readFile(pkgPath, 'utf8'));
      if (pkg.scripts?.build) return { kind: 'npm-build', argv: ['npm', 'run', 'build'], cwd: root };
    } catch {
      /* */
    }
  }
  return { kind: 'npm-test-fallback', argv: ['npm', 'test'], cwd: root, note: 'no-build-script' };
}

/** @param {string} projectKey @param {string} [iso] */
export function mergeWindowBoardLine(projectKey, iso = new Date().toISOString()) {
  const key = String(projectKey || '').trim() || 'project';
  return `OWNER WINDOW OPEN ${key} by owner ${iso} items (заполните GO-список в BOARD перед слиянием)`;
}

/**
 * @param {'ru' | 'en'} language
 */
export function integrActionLabels(language = 'ru') {
  const en = language === 'en';
  return Object.freeze({
    'merge-open': en ? 'Merge to main' : 'Залить в main',
    'build-local': en ? 'Local build' : 'Локальная сборка',
    build: en ? 'Build (npm)' : 'Собрать (npm)',
    test: en ? 'Run tests' : 'Тесты',
    cleanup: en ? 'Clean dev debris' : 'Уборка мусора',
    status: en ? 'Git status' : 'Статус git',
    branch: en ? 'New branch' : 'Новая ветка',
    commit: en ? 'Commit' : 'Коммит',
    rollback: en ? 'Rollback point' : 'Точка отката',
  });
}
