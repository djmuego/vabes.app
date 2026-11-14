import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { mkdtemp, rm, rmdir, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { promisify } from 'node:util';

const exec = promisify(execFile);

test('the Windows recovery entry passes verified observations into the JS startup helper', {
  skip: process.platform !== 'win32',
}, async t => {
  const temp = await mkdtemp(path.join(tmpdir(), 'vabes-core-fixture-'));
  const crashRunner = path.join(temp, 'coordinator-exit.mjs');
  try {
    await writeFile(crashRunner, [
      "import { createInterface } from 'node:readline';",
      "const lines = createInterface({input: process.stdin});",
      "const rows = lines[Symbol.asyncIterator]();",
      "console.log(JSON.stringify({op: 'inspect'}));",
      "await rows.next();",
      "console.log(JSON.stringify({op: 'spawn'}));",
      "await rows.next();",
      "process.exit(21);",
    ].join('\n'));

    const shell = path.join(process.env.SystemRoot, 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe');
    const { stdout } = await exec(shell, [
      '-NoLogo', '-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-File',
      path.join(import.meta.dirname, 'recover-monitor.fixture.ps1'), process.execPath, crashRunner,
    ], { windowsHide: true, timeout: 35_000 });
    const { sockets, cases } = JSON.parse(stdout.replace(/^\uFEFF/, ''));
    assert.deepEqual(sockets, [701, 702]);

    for (const [name, expected] of [
      ['existing', ['already-running', undefined, 0, 0, 0, 1]],
      ['existing-replaced', ['busy', 'core-present', 0, 0, 0, 1]],
      ['foreign', ['failed', 'port-occupied', 0, 0, 0, 0]],
      ['unbound-core', ['busy', 'core-present', 0, 0, 0, 0]],
      ['bind-unverified', ['failed', 'occupancy-unverified', 0, 0, 0, 0]],
      ['start', ['started', undefined, 1, 0, 1, 1]],
      ['race-before-spawn', ['failed', 'spawn-failed', 0, 0, 0, 0]],
      ['competing-listener', ['failed', 'listener-mismatch', 1, 1, 1, 0]],
    ]) {
      await t.test(name, () => {
        const { outcome, spawns, stops, disposals, probes } = cases.find(item => item.name === name);
        assert.deepEqual([outcome.status, outcome.reason, spawns, stops, disposals, probes], expected);
      });
    }
    await t.test('coordinator EOF cleans up only the fixture child', () => {
      const { outcome, spawns, stops, disposals } = cases.find(item => item.name === 'coordinator-eof');
      assert.equal(outcome.status, 'threw');
      assert.match(outcome.reason, /coordinator response/);
      assert.deepEqual([spawns, stops, disposals], [1, 1, 1]);
    });
  } finally {
    await rm(crashRunner, { force: true });
    await rmdir(temp);
  }
});

