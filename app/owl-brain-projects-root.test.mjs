import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createOwlBrain } from './owl-brain.mjs';

test('W196: «Папка проектов» is saved, validated, kept across other saves and shown with a suggestion', async () => {
  const tmp = process.platform === 'win32' ? path.resolve(import.meta.dirname, '..', '.tmp') : os.tmpdir();
  fs.mkdirSync(tmp, { recursive: true });
  const base = fs.mkdtempSync(path.join(tmp, 'vabes-owl-root-'));
  const dir = path.join(base, 'owl');
  const root = path.join(base, 'project');
  fs.mkdirSync(path.join(root, 'luna'), { recursive: true });
  fs.mkdirSync(path.join(root, 'vabes.app'), { recursive: true });
  const folders = [{ key: 'luna', folder: path.join(root, 'luna') }, { key: 'vabes', folder: path.join(root, 'vabes.app') }];
  const brain = createOwlBrain({ dir, env: {}, getStatus: () => ({}), projects: () => [], forward: () => null,
    readCommands: () => [], log: () => {}, projectFolders: () => folders });
  try {
    const before = (await brain.handle({ op: 'status' })).data.owl.workspace;
    assert.equal(before.projectsRoot, '');
    assert.equal(before.suggested, fs.realpathSync(root));
    const saved = await brain.handle({ op: 'save', lang: 'ru', workspace: { projectsRoot: root, hidden: 'vibes.app, _ПУЛЬТ' } });
    assert.equal(saved.data.ok, true, JSON.stringify(saved.data));
    assert.deepEqual(brain.settings().workspace, { projectsRoot: fs.realpathSync(root), hidden: ['vibes.app', '_ПУЛЬТ'] });
    assert.equal(saved.data.owl.workspace.name, 'project');
    assert.equal(saved.data.owl.workspace.available, true);
    await brain.handle({ op: 'save', lang: 'ru', voice: { speed: 1 } });
    assert.equal(brain.settings().workspace.projectsRoot, fs.realpathSync(root), 'another save keeps the folder');
    const bad = await brain.handle({ op: 'save', lang: 'ru', workspace: { projectsRoot: path.parse(base).root } });
    assert.equal(bad.data.ok, false);
    assert.equal(bad.data.error, 'invalid-projects-root');
    assert.match(bad.data.message, /Корень диска/);
    assert.equal(brain.settings().workspace.projectsRoot, fs.realpathSync(root), 'a refused save changes nothing');
    await brain.handle({ op: 'save', lang: 'en', workspace: { projectsRoot: '' } });
    assert.equal(brain.settings().workspace.projectsRoot, '');
  } finally { fs.rmSync(base, { recursive: true, force: true }); }
});
