import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { materializeManagedCycle, buildCycleConfigFromTemplate } from './project-cycle-templates.mjs';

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

test('materializeManagedCycle writes ps1 launcher and STOP without starting', () => {
  const root = fs.mkdtempSync(path.join(process.cwd(), '.tmp', 'cycle-template-'));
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
});