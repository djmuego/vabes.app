import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const node = process.env.VABES_NODE || 'D:\\project\\tools\\node\\node-v24.20.0-win-x64\\node.exe';
const script = path.join(path.dirname(fileURLToPath(import.meta.url)), 'architect-smoke.mjs');

describe('architect-smoke tool', () => {
  it('runs with --fake only', () => {
    const run = spawnSync(node, [script, '--fake', '--provider', 'claude'], { encoding: 'utf8' });
    assert.equal(run.status, 0, run.stderr);
    const row = JSON.parse(run.stdout.trim());
    assert.equal(row.ok, true);
    assert.equal(row.text, 'OK');
    assert.ok(row.msTotal >= 0);
  });
});