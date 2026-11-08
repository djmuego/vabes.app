import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import os from 'node:os';
import fs from 'node:fs';
import {
  scanCleanupTargets,
  formatBytesShort,
  mergeWindowBoardLine,
  resolveLocalBuildCommand,
} from './project-integr-actions.mjs';

test('mergeWindowBoardLine includes project key', () => {
  const line = mergeWindowBoardLine('vabes', '2026-11-08T00:00:00.000Z');
  assert.match(line, /OWNER WINDOW OPEN vabes/);
});

test('resolveLocalBuildCommand requires widget script', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'vabes-integr-'));
  assert.equal(resolveLocalBuildCommand(dir), null);
  fs.mkdirSync(path.join(dir, 'widget'), { recursive: true });
  fs.writeFileSync(path.join(dir, 'widget', 'build-widget.ps1'), '# stub\n');
  const spec = resolveLocalBuildCommand(dir);
  assert.ok(spec?.argv?.some((a) => String(a).includes('build-widget.ps1')));
  fs.rmSync(dir, { recursive: true, force: true });
});

test('scanCleanupTargets counts tmp folder', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'vabes-clean-'));
  const tmp = path.join(dir, '.tmp');
  fs.mkdirSync(tmp, { recursive: true });
  fs.writeFileSync(path.join(tmp, 'a.txt'), 'hello');
  const scan = scanCleanupTargets(dir, { readdirSync: fs.readdirSync, statSync: fs.statSync, lstatSync: fs.lstatSync });
  assert.ok(scan.items.some((i) => i.id === 'tmp' && i.bytes >= 5));
  fs.rmSync(dir, { recursive: true, force: true });
});

test('formatBytesShort', () => {
  assert.match(formatBytesShort(5_000_000, 'ru'), /МБ/);
});
