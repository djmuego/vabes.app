/** AUD-18C: compare embed generators to live HTML without writing app/index.html. */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { spawnSync } from 'node:child_process';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const htmlPath = path.join(root, 'app', 'index.html');
const allowlistPath = path.join(root, 'docs', 'audit-2026-11-11', 'evidence', 'embed-known-drift-allowlist.json');

const CHECK_SCRIPTS = [
  'tools/build-library-index.mjs',
  'tools/build-owl-audio-runtime.mjs',
];

function readAllowlist() {
  try {
    const raw = JSON.parse(fs.readFileSync(allowlistPath, 'utf8'));
    return Array.isArray(raw.bundles) ? raw.bundles : [];
  } catch {
    return [];
  }
}

function extractBlock(html, start, end) {
  const s = html.indexOf(start);
  const e = html.indexOf(end);
  if (s < 0 || e <= s) return null;
  return html.slice(s, e + end.length);
}

function runCheckScript(rel) {
  const script = path.join(root, rel);
  if (!fs.existsSync(script)) return { ok: false, error: 'missing-script' };
  const r = spawnSync(process.execPath, [script, '--check'], {
    cwd: root,
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  return { ok: r.status === 0, stdout: r.stdout, stderr: r.stderr, code: r.status };
}

/**
 * @param {string} htmlPathOverride optional temp index copy (never mutates primary when set)
 */
export function runEmbedCheck({ htmlPathOverride } = {}) {
  const html = fs.readFileSync(htmlPathOverride || htmlPath, 'utf8');
  const results = [];
  for (const rel of CHECK_SCRIPTS) {
    const run = runCheckScript(rel);
    results.push({ kind: 'script', name: rel, status: run.ok ? 'ok' : 'fail', detail: run.stderr || run.stdout || '' });
  }

  const tmpDir = path.join(root, '.tmp', 'embed-check');
  fs.mkdirSync(tmpDir, { recursive: true });
  const tmpHtml = path.join(tmpDir, `index-${Date.now()}.html`);
  fs.copyFileSync(htmlPathOverride || htmlPath, tmpHtml);

  for (const row of readAllowlist()) {
    const live = extractBlock(html, row.start, row.end);
    if (!live) {
      results.push({ kind: 'known-drift', id: row.id, status: 'missing-markers' });
      continue;
    }
    results.push({
      kind: 'known-drift',
      id: row.id,
      status: 'known-drift',
      reason: row.reason,
      bytes: Buffer.byteLength(live, 'utf8'),
    });
  }

  const failed = results.filter((r) => r.status === 'fail' || r.status === 'missing-markers');
  return { ok: failed.length === 0, results, tmpHtml };
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  const report = runEmbedCheck();
  for (const row of report.results) {
    const tag = row.status === 'ok' ? 'OK' : row.status === 'known-drift' ? 'KNOWN-DRIFT' : 'FAIL';
    process.stdout.write(`${tag} ${row.name || row.id}: ${row.status}${row.reason ? ` — ${row.reason}` : ''}\n`);
  }
  if (!report.ok) process.exitCode = 1;
}