import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'fs';
import path from 'path';
import vm from 'node:vm';
import { fileURLToPath } from 'url';
import { embedProjectPlanLaunch } from '../../tools/build-project-plan-launch.mjs';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const markerStart = '<!-- VABES_PROJECT_PLAN_LAUNCH_START -->';
const markerEnd = '<!-- VABES_PROJECT_PLAN_LAUNCH_END -->';
const htmlPath = path.join(root, 'app', 'index.html');
const tmpDir = path.join(root, '.tmp', 'ppl-reconcile');
const tmpHtml = path.join(tmpDir, 'index-parity.html');

function sha256File(filePath) {
  const data = fs.readFileSync(filePath);
  return crypto.createHash('sha256').update(data).digest('hex');
}

function embedSlice(html) {
  const i0 = html.indexOf(markerStart);
  const i1 = html.indexOf(markerEnd);
  assert.ok(i0 >= 0 && i1 > i0, 'plan launch markers missing');
  return html.slice(i0, i1 + markerEnd.length);
}

function scriptFromEmbedBlock(block) {
  const match = block.match(/<script>([\s\S]*?)<\/script>/);
  assert.ok(match, 'plan launch embed must include a script block');
  return match[1];
}

test('build-project-plan-launch matches live embed byte-for-byte on a temp index copy', () => {
  fs.mkdirSync(tmpDir, { recursive: true });
  const worktreeHashBefore = sha256File(htmlPath);
  const liveEmbed = embedSlice(fs.readFileSync(htmlPath, 'utf8'));
  fs.copyFileSync(htmlPath, tmpHtml);
  embedProjectPlanLaunch({ root, htmlPath: tmpHtml, write: true });
  const rebuiltEmbed = embedSlice(fs.readFileSync(tmpHtml, 'utf8'));
  assert.equal(rebuiltEmbed, liveEmbed);
  new vm.Script(scriptFromEmbedBlock(rebuiltEmbed), { filename: 'project-plan-launch-embed.js' });
  const worktreeHashAfter = sha256File(htmlPath);
  assert.equal(worktreeHashAfter, worktreeHashBefore, 'worktree app/index.html must not change during parity test');
});