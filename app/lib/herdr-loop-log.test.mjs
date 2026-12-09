// HERDR-LOG-1 c): a loop run inside a Herdr pane writes loop.log exactly as a background run started by the board.
// A Herdr pane is an interactive PowerShell in a ConPTY where `herdr pane run` types the command; node-pty gives the same.
// Each run is one iteration (VABES_LOOP_ONCE) on a temp copy with a fake executor (`cmd /c echo RESULT: ...`):
// no provider is called and no real lane, budget or queue file is touched.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { hiddenCmd } from './hidden-cmd.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const windows = process.platform === 'win32';
const env = { ...process.env, VABES_LOOP_ONCE: '1' };
let nodePty = null; try { nodePty = createRequire(import.meta.url)('node-pty'); } catch {} // optional dependency of the terminal page

// Each lane kind with the command its launcher really uses: Control\Cycles .cmd runs cursor-loop.ps1 with -File,
// the night conveyor runs start-loop.cmd (loop-main.ps1 is UTF-8 without BOM, so -File would misparse it).
const KINDS = [
  { name: 'cursor-loop (Control\\Cycles launcher)', files: ['tools/cursor-loop/cursor-loop.ps1'], prompt: 'lane-k-prompt.md',
    background: (d) => `powershell.exe -NoLogo -NoProfile -NonInteractive -WindowStyle Hidden -ExecutionPolicy Bypass -File "${path.join(d, 'cursor-loop.ps1')}"`,
    pane: (d) => `powershell -NoLogo -NoProfile -ExecutionPolicy Bypass -File "${path.join(d, 'cursor-loop.ps1')}"` },
  { name: 'night loop-main (start-loop.cmd)', files: ['tools/night/claude/loop-main.ps1', 'tools/night/claude/start-loop.cmd'], prompt: 'iteration-prompt.md',
    background: (d) => `"${path.join(d, 'start-loop.cmd')}"`,
    pane: (d) => `& "${path.join(d, 'start-loop.cmd')}"` },
];

function fixture(kind) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'herdr-loop-log-'));
  for (const f of kind.files) fs.copyFileSync(path.join(root, f), path.join(dir, path.basename(f)));
  fs.writeFileSync(path.join(dir, kind.prompt), 'fixture prompt\n');
  fs.writeFileSync(path.join(dir, 'config.json'), JSON.stringify({
    command: 'cmd', args: ['/d', '/c', 'echo', 'RESULT: STATUS fixture-agent'], model: '', maxIterations: 1, workdir: dir,
    provider: 'fixture', budgetDir: path.join(dir, 'budget'), scratchRoot: path.join(dir, 'scratch'), laneName: 'fixture',
    idlePauseMinutes: 1, pauseBetweenIterationsSeconds: 1, iterationTimeoutMinutes: 1, maxConsecutiveFailures: 1,
  }));
  return dir;
}

const runBackground = (line) => new Promise((resolve, reject) => {
  const child = spawn(...hiddenCmd(line, env)); // exactly how the board starts a lane
  const t = setTimeout(() => { child.kill(); reject(new Error('background run timed out')); }, 90000);
  child.on('exit', (code) => { clearTimeout(t); resolve(code); });
});

const runInPane = (dir, line) => new Promise((resolve, reject) => {
  const pty = nodePty.spawn('powershell.exe', ['-NoLogo', '-NoProfile'], { name: 'xterm-256color', cols: 120, rows: 30, cwd: dir, env });
  let out = '', typed = false;
  const close = () => { try { pty.kill(); } catch {} }; // releases the ConPTY handles so the test process can exit
  const t = setTimeout(() => { close(); reject(new Error('pane run timed out:\n' + out.slice(-2000))); }, 90000);
  pty.onData((d) => {
    out += d;
    // The prompt is followed by CSI and an OSC title sequence; strip both before looking for "PS ...>".
    if (!typed && /PS [^\r\n]*>$/.test(out.replace(/\x1b\][^\x07]*\x07|\x1b\[[0-9;?]*[A-Za-z]/g, '').trimEnd())) {
      typed = true;
      pty.write(`${line}; exit $LASTEXITCODE\r`);
    }
  });
  pty.onExit(({ exitCode }) => { clearTimeout(t); close(); resolve(exitCode); });
});

const normalized = (dir) => fs.readFileSync(path.join(dir, 'logs', 'loop.log'), 'utf8').split(/\r?\n/).filter(Boolean)
  .map((l) => l.replace(/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d /, '<ts> ').split(dir).join('<dir>').replace(/\d{4}-\d\d-\d\d \d\d:\d\d(:\d\d)?/g, '<time>'));

for (const kind of KINDS) {
  test(`${kind.name}: loop.log in a Herdr pane equals a background run`, { skip: !windows ? 'Windows-only' : !nodePty && 'node-pty is not installed', timeout: 240000 }, async () => {
    const a = fixture(kind), b = fixture(kind);
    try {
      assert.equal(await runBackground(kind.background(a)), 0);
      assert.equal(await runInPane(b, kind.pane(b)), 0);
      const bg = normalized(a), pane = normalized(b);
      assert.ok(bg.includes('<ts> iteration 1 end exit=0 RESULT: STATUS fixture-agent'), 'a full iteration reached loop.log:\n' + bg.join('\n'));
      assert.ok(bg.every((l) => l.startsWith('<ts> ')), 'every loop.log line keeps its timestamp prefix');
      assert.deepEqual(pane, bg);
    } finally {
      for (const d of [a, b]) fs.rmSync(d, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
    }
  });
}
