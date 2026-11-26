import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

const SCRIPT_SRC_RE = /<script\b[^>]*\bsrc=["']([^"']+)["']/gi;

export function externalScriptPathsFromIndex(indexHtml) {
  const out = [];
  let m;
  while ((m = SCRIPT_SRC_RE.exec(indexHtml)) !== null) {
    const src = m[1];
    if (src.startsWith('http://') || src.startsWith('https://') || src.startsWith('data:')) continue;
    out.push(src.replace(/^\//, ''));
  }
  return out;
}

export function clientBuildWatchPaths(appDir) {
  const indexPath = path.join(appDir, 'index.html');
  const html = fs.readFileSync(indexPath, 'utf8');
  const rel = externalScriptPathsFromIndex(html);
  const files = [indexPath, ...rel.map((r) => path.join(appDir, r))];
  return [...new Set(files)];
}

export function fingerprintClientBuildFiles(files, readStat = (f) => fs.statSync(f)) {
  const h = crypto.createHash('sha256');
  const entries = [];
  for (const f of files) {
    try {
      const st = readStat(f);
      entries.push({ f, size: st.size, mtimeMs: st.mtimeMs });
    } catch {
      entries.push({ f, missing: true });
    }
  }
  entries.sort((a, b) => a.f.localeCompare(b.f));
  for (const e of entries) h.update(JSON.stringify(e));
  return h.digest('hex').slice(0, 12);
}

export function readPackageVersion(packageJsonPath) {
  try {
    const pkg = JSON.parse(fs.readFileSync(packageJsonPath, 'utf8'));
    const v = String(pkg.version || '').trim();
    return v || '0.0.0';
  } catch {
    return '0.0.0';
  }
}

export function createClientBuildTracker({ appDir, onChange, debounceMs = 800 }) {
  const watchFiles = clientBuildWatchPaths(appDir);
  let clientBuild = fingerprintClientBuildFiles(watchFiles);
  let timer = null;
  let watchers = [];

  function bump() {
    const next = fingerprintClientBuildFiles(watchFiles);
    if (next === clientBuild) return;
    clientBuild = next;
    onChange?.(clientBuild);
  }

  function schedule() {
    clearTimeout(timer);
    timer = setTimeout(bump, debounceMs);
    timer.unref?.();
  }

  for (const file of watchFiles) {
    try {
      const w = fs.watch(file, { persistent: false }, schedule);
      watchers.push(w);
    } catch { /* missing optional asset */ }
  }

  return {
    get clientBuild() { return clientBuild; },
    watchFiles,
    refresh() { bump(); return clientBuild; },
    stop() {
      clearTimeout(timer);
      for (const w of watchers) { try { w.close(); } catch {} }
      watchers = [];
    },
  };
}