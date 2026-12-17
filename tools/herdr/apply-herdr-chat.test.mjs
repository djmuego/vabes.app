import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const script = path.join(__dirname, 'apply-herdr-chat.ps1');
const repoRoot = path.resolve(__dirname, '..', '..');
const diffBase = '069d3428';
const diffHead = '67cec5f2';
const obsidianReport = 'Obsidian/90 Источники/Отчёты/Cursor/2026-12-17 HERDR-CHAT-APPLY-1.md';
const pwsh = path.join(process.env.SystemRoot || 'C:\\Windows', 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe');

function git(args) {
  const r = spawnSync('git', args, { cwd: repoRoot, encoding: 'utf8' });
  if (r.status !== 0) throw new Error(`git ${args.join(' ')}: ${r.stderr || r.stdout}`);
  return (r.stdout || '').trim();
}

const diffHeadWithMeta = () => git(['rev-parse', 'HEAD']);

function runPs(args, cwd = repoRoot) {
  return spawnSync(pwsh, ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', script, ...args], {
    cwd,
    encoding: 'utf8',
    timeout: 180_000,
  });
}

function allowListedPaths(range) {
  return git(['diff', '--name-only', `${range}`, '--', 'app', 'tools/herdr']).split(/\r?\n/).filter(Boolean);
}

function snapshotTree(root, relPaths) {
  const snap = new Map();
  for (const rel of relPaths) {
    const p = path.join(root, rel);
    if (fs.existsSync(p)) snap.set(rel, fs.readFileSync(p));
    else snap.set(rel, null);
  }
  return snap;
}

function withFixture(fn) {
  const slot = fs.mkdtempSync(path.join(os.tmpdir(), 'herdr-chat-apply-'));
  const fixture = path.join(slot, 'tree');
  git(['worktree', 'add', '--detach', fixture, diffBase]);
  try {
    return fn(fixture);
  } finally {
    git(['worktree', 'remove', '--force', fixture]);
    fs.rmSync(slot, { recursive: true, force: true });
  }
}

test('apply-herdr-chat.ps1 parses', () => {
  const r = spawnSync(pwsh, [
    '-NoProfile', '-NoLogo', '-Command',
    `$e=$null; [void][System.Management.Automation.Language.Parser]::ParseFile('${script.replace(/'/g, "''")}', [ref]$null, [ref]$e); if ($e) { $e | % { $_.ToString() }; exit 1 }`,
  ], { encoding: 'utf8' });
  assert.equal(r.status, 0, r.stderr || r.stdout);
});

test('fixture: dry-run, strict apply+rollback, conflict abort', () => {
  withFixture((fixture) => {
    const paths = allowListedPaths(`${diffBase}..${diffHead}`);
    const before = snapshotTree(fixture, paths);

    const dry = runPs(['-DryRun', '-PrimaryTree', fixture, '-RepoRoot', repoRoot]);
    assert.equal(dry.status, 0, dry.stderr || dry.stdout);
    assert.deepEqual(snapshotTree(fixture, paths), before);

    const apply = runPs(['-PrimaryTree', fixture, '-RepoRoot', repoRoot, '-StrictHeadCheck']);
    assert.equal(apply.status, 0, apply.stderr || dry.stdout);
    for (const rel of paths) {
      const blob = git(['rev-parse', `${diffHead}:${rel}`]);
      const onDisk = spawnSync('git', ['hash-object', path.join(fixture, rel)], { cwd: repoRoot, encoding: 'utf8' }).stdout.trim();
      assert.equal(onDisk, blob, rel);
    }

    const roll = runPs(['-Rollback', '-PrimaryTree', fixture, '-RepoRoot', repoRoot]);
    assert.equal(roll.status, 0, roll.stderr || roll.stdout);
    for (const [rel, buf] of before) {
      if (buf === null) assert.ok(!fs.existsSync(path.join(fixture, rel)), rel);
      else assert.deepEqual(fs.readFileSync(path.join(fixture, rel)), buf, rel);
    }

    const backupRoot = path.join(fixture, 'logs', '_herdr', 'apply-backup');
    const dirCount = fs.readdirSync(backupRoot).length;
    fs.writeFileSync(path.join(fixture, 'app/monitor.mjs'), '/* fixture conflict */\n');
    const bad = runPs(['-PrimaryTree', fixture, '-RepoRoot', repoRoot]);
    assert.notEqual(bad.status, 0);
    assert.equal(fs.readdirSync(backupRoot).length, dirCount);
  });
});

test('fixture: unrelated index.html edit applies and rollback restores edited bytes', () => {
  withFixture((fixture) => {
    const paths = allowListedPaths(`${diffBase}..${diffHead}`);
    const indexPath = path.join(fixture, 'app/index.html');
    const marker = '\n/* HERDR-CHAT-APPLY-1 unrelated fixture marker */\n';
    const edited = Buffer.concat([fs.readFileSync(indexPath), Buffer.from(marker)]);
    fs.writeFileSync(indexPath, edited);

    const before = snapshotTree(fixture, paths);
    assert.deepEqual(before.get('app/index.html'), edited);

    const apply = runPs(['-PrimaryTree', fixture, '-RepoRoot', repoRoot]);
    assert.equal(apply.status, 0, apply.stderr || apply.stdout);
    assert.notDeepEqual(fs.readFileSync(indexPath), edited);

    const roll = runPs(['-Rollback', '-PrimaryTree', fixture, '-RepoRoot', repoRoot]);
    assert.equal(roll.status, 0, roll.stderr || roll.stdout);
    assert.deepEqual(fs.readFileSync(indexPath), edited);
  });
});

test('fixture: BOARD and Obsidian excluded from apply when DiffHead includes them', () => {
  withFixture((fixture) => {
    const boardPath = path.join(fixture, 'BOARD.md');
    const boardMarker = '\n/* APPLY-2 fixture BOARD marker */\n';
    fs.appendFileSync(boardPath, boardMarker);
    const reportPath = path.join(fixture, obsidianReport);
    fs.mkdirSync(path.dirname(reportPath), { recursive: true });
    const reportBytes = Buffer.from('/* APPLY-2 fixture Obsidian marker */\n');
    fs.writeFileSync(reportPath, reportBytes);

    const metaPaths = ['BOARD.md', obsidianReport];
    const beforeMeta = snapshotTree(fixture, metaPaths);

    const dry = runPs([
      '-DryRun', '-PrimaryTree', fixture, '-RepoRoot', repoRoot,
      '-DiffHead', diffHeadWithMeta(),
    ]);
    assert.equal(dry.status, 0, dry.stdout);
    assert.match(dry.stdout, /Исключены из patch/);
    assert.match(dry.stdout, /BOARD\.md/);
    assert.match(dry.stdout, /Obsidian/);

    const apply = runPs([
      '-PrimaryTree', fixture, '-RepoRoot', repoRoot,
      '-DiffHead', diffHeadWithMeta(), '-StrictHeadCheck',
    ]);
    assert.equal(apply.status, 0, apply.stderr || apply.stdout);

    const afterMeta = snapshotTree(fixture, metaPaths);
    for (const rel of metaPaths) {
      assert.deepEqual(afterMeta.get(rel), beforeMeta.get(rel), rel);
    }
  });
});