import assert from 'node:assert/strict';
import { test } from 'node:test';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { inventory, verifyBundle } from './verify.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../../../..');
const staging = resolve(root, '.worktrees/codex-project-interior-1119/.tmp/project-composition-1120/release-packaging');
const basePin = '83794f3cb1a2775dd527c7bc991ed31265a3b44a7aadae0289f630a79eb686bd';
const baseHtml = 'd48976faf88a6acf5a2ff480f6e8c78b6f43accb5b5968bf3984644401a711ad';
const variantPin = '9a2f0e4e2ae781283f218ec32ba8c98d87f9d9718e17415d72c09f0adfd0e3ba';
const entry = { path: 'payload/app/index.html', bytes: 0, sha256: 'a'.repeat(64) };

test('base inventory independently matches the advertised 25 files and accepted HTML', async () => {
  const { count, manifest } = await verifyBundle(resolve(staging, 'package'), basePin);
  assert.equal(count, 25);
  assert.equal(manifest.files.find(file => file.path === entry.path)?.sha256, baseHtml);
  assert.equal(manifest.cpuRoute.url, '/api/tts');
  assert.equal(manifest.cpuRoute.origin, '127.0.0.1');
});

test('background variant is a verified overlay bound to the same base', async () => {
  const { count, manifest } = await verifyBundle(resolve(staging, 'background'), variantPin);
  assert.equal(count, 2);
  assert.equal(manifest.base.htmlSha256, baseHtml);
  assert.equal(manifest.base.manifestSha256, basePin);
  assert.notEqual(manifest.files.find(file => file.path === entry.path)?.sha256, baseHtml);
});

test('invalid paths, Windows aliases and manifest overrides are rejected', () => {
  for (const path of ['../escape', 'a/../escape', 'a//b', '/absolute', 'C:/x', 'a\\b']) {
    assert.throws(() => inventory([{ ...entry, path }]), /Invalid inventory entry/);
  }
  assert.throws(() => inventory([{ ...entry, path: 'BUILD.JSON' }]), /Duplicate inventory path/);
  assert.throws(() => inventory([entry, { ...entry, path: entry.path.toUpperCase() }]), /Duplicate inventory path/);
});

test('a mismatched manifest pin is rejected before inspecting payload', async () => {
  await assert.rejects(verifyBundle(resolve(staging, 'package'), '0'.repeat(64)), /Manifest verification failed/);
});
