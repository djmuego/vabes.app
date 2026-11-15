import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { execFileSync } from 'node:child_process';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const markerStart = '<!-- VABES_PROJECT_PLAN_LAUNCH_START -->';
const markerEnd = '<!-- VABES_PROJECT_PLAN_LAUNCH_END -->';
const htmlPath = path.join(root, 'app', 'index.html');
const tmpDir = path.join(root, '.tmp', 'ppl-reconcile');
const tmpHtml = path.join(tmpDir, 'index-parity.html');

test('build-project-plan-launch matches live embed byte-for-byte on a temp index copy', () => {
  fs.mkdirSync(tmpDir, { recursive: true });
  fs.copyFileSync(htmlPath, tmpHtml);
  const before = fs.readFileSync(htmlPath, 'utf8');
  const i0 = before.indexOf(markerStart);
  const i1 = before.indexOf(markerEnd);
  const embed = before.slice(i0, i1 + markerEnd.length);
  const node = process.execPath;
  const buildScript = path.join(root, 'tools', 'build-project-plan-launch.mjs');
  const origCwd = process.cwd();
  const origHtml = path.join(root, 'app', 'index.html');
  const backup = path.join(tmpDir, 'index-primary-backup.html');
  try {
    fs.copyFileSync(origHtml, backup);
    fs.copyFileSync(tmpHtml, origHtml);
    process.chdir(root);
    execFileSync(node, [buildScript], { stdio: 'pipe' });
    const after = fs.readFileSync(origHtml, 'utf8');
    const j0 = after.indexOf(markerStart);
    const j1 = after.indexOf(markerEnd);
    const rebuilt = after.slice(j0, j1 + markerEnd.length);
    assert.equal(rebuilt, embed);
  } finally {
    fs.copyFileSync(backup, origHtml);
    process.chdir(origCwd);
  }
});