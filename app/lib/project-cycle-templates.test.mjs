import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  materializeManagedCycle,
  buildCycleConfigFromTemplate,
  readManagedCyclePrompt,
  rematerializeManagedCycle,
  snapshotManagedCycleFolder,
  restoreManagedCycleFolder,
} from './project-cycle-templates.mjs';

test('template config keeps project workdir and drops template machine path from args', () => {
  const cfg = buildCycleConfigFromTemplate({
    command: 'codex',
    args: ['exec', '-C', 'D:\\project\\vabes.app', '@{PROMPT_FILE}'],
    workdir: 'D:\\project\\vabes.app',
    model: 'gpt-test',
  }, { projectFolder: 'D:\\work\\my project', provider: 'codex', role: 'coder', model: 'custom', name: 'Test' });
  assert.equal(cfg.workdir, 'D:\\work\\my project');
  assert.equal(cfg.projectFolder, 'D:\\work\\my project');
  assert.equal(cfg.model, 'custom');
  assert.ok(cfg.args.includes('D:\\work\\my project'));
  assert.ok(!JSON.stringify(cfg).includes('vabes.app'));
});

test('replaceWorkdirInArgs keeps project paths that contain replacement specials', () => {
  const cfg = buildCycleConfigFromTemplate({
    command: 'codex',
    args: ['-C', 'D:\\project\\vabes.app'],
    workdir: 'D:\\project\\vabes.app',
  }, { projectFolder: 'D:\\work\\$& folder', provider: 'codex', role: 'coder', model: '', name: '' });
  assert.equal(cfg.args[1], 'D:\\work\\$& folder');
});

test('materializeManagedCycle writes ps1 launcher and STOP without starting', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'cycle-template-'));
  const project = path.join(root, 'proj with spaces');
  const cycle = path.join(root, 'cycles', 'abc');
  fs.mkdirSync(project);
  const fake = {
    cursor: 'C:\\fake\\cursor.exe',
    codex: 'C:\\fake\\codex.exe',
    claude: 'C:\\fake\\claude.exe',
  };
  for (const provider of ['cursor', 'codex', 'claude']) {
    const out = materializeManagedCycle({
      directory: path.join(root, 'cycles', provider),
      projectFolder: project,
      provider,
      role: 'coder',
      model: provider === 'codex' ? 'gpt-6-luna' : 'test-model',
      prompt: 'Do the fixture task',
      appRoot: path.resolve(process.cwd(), '..'),
      findExecutable: id => fake[id],
    });
    assert.ok(fs.existsSync(path.join(out.folder, 'config.json')));
    assert.ok(fs.existsSync(path.join(out.folder, 'cursor-loop.ps1')));
    assert.ok(fs.existsSync(path.join(out.launcher)));
    assert.ok(fs.existsSync(path.join(out.folder, 'STOP')));
    const config = JSON.parse(fs.readFileSync(path.join(out.folder, 'config.json'), 'utf8'));
    assert.equal(config.workdir, project);
    assert.equal(config.provider, provider);
    assert.ok(!config.args?.some(a => typeof a === 'string' && a.replace(/\\/g, '/').toLowerCase() === 'd:/project/vabes.app'));
    assert.equal(config.workdir, project);
  }
  fs.rmSync(root, { recursive: true, force: true });
});

test('rematerializeManagedCycle keeps custom prompt and recreates STOP when missing', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'cycle-remat-'));
  const project = path.join(root, 'proj');
  const cycle = path.join(root, 'cycle');
  fs.mkdirSync(project);
  const fake = id => 'C:\\fake\\' + id + '.exe';
  materializeManagedCycle({
    directory: cycle,
    projectFolder: project,
    provider: 'codex',
    role: 'coder',
    model: 'm1',
    prompt: 'MY CUSTOM PROMPT',
    appRoot: path.resolve(process.cwd(), '..'),
    findExecutable: fake,
  });
  fs.unlinkSync(path.join(cycle, 'STOP'));
  rematerializeManagedCycle({
    directory: cycle,
    projectFolder: project,
    provider: 'codex',
    role: 'coder',
    model: 'm2',
    appRoot: path.resolve(process.cwd(), '..'),
    findExecutable: fake,
  });
  assert.equal(readManagedCyclePrompt(cycle, 'codex'), 'MY CUSTOM PROMPT');
  assert.ok(fs.existsSync(path.join(cycle, 'STOP')));
  fs.rmSync(root, { recursive: true, force: true });
});

test('restoreManagedCycleFolder removes prompt files created during a failed switch', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'cycle-rollback-'));
  const project = path.join(root, 'proj');
  const cycle = path.join(root, 'cycle');
  fs.mkdirSync(project);
  materializeManagedCycle({
    directory: cycle,
    projectFolder: project,
    provider: 'codex',
    role: 'coder',
    model: 'm1',
    prompt: 'KEEP',
    appRoot: path.resolve(process.cwd(), '..'),
    findExecutable: () => 'C:\\fake\\codex.exe',
  });
  const snap = snapshotManagedCycleFolder(cycle);
  fs.writeFileSync(path.join(cycle, 'iteration-prompt.md'), 'partial claude prompt\n');
  restoreManagedCycleFolder(cycle, snap);
  assert.ok(!fs.existsSync(path.join(cycle, 'iteration-prompt.md')));
  assert.equal(readManagedCyclePrompt(cycle, 'codex'), 'KEEP');
  fs.rmSync(root, { recursive: true, force: true });
});