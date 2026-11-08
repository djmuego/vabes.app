import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { createOwlDataBackup, lastOwlBackupMeta } from './vabes-owl-backup.mjs';

test('createOwlDataBackup copies owl.json and manifest', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'owl-bak-'));
  fs.writeFileSync(path.join(dir, 'owl.json'), '{"ok":true}\n', 'utf8');
  const out = createOwlDataBackup(dir);
  assert.equal(out.ok, true);
  assert.ok(fs.existsSync(path.join(out.dir, 'owl.json')));
  assert.ok(fs.existsSync(path.join(out.dir, 'manifest.json')));
  const last = lastOwlBackupMeta(dir);
  assert.equal(last.dir, out.dir);
});
