import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { EventEmitter } from 'node:events';
import { createProjectRegistry, pickProjectFolder, cancelProjectFolder } from './project-registry.mjs';
import { createManagedCycleFiles } from './managed-loop.mjs';
fs.mkdirSync(path.join(process.cwd(), '.tmp'), { recursive: true });

function fixture() {
  const dir = fs.mkdtempSync(path.join(process.cwd(), '.tmp', 'registry-test-')), project = path.join(dir, 'selected-project'), file = path.join(dir, 'private', 'projects.json'); fs.mkdirSync(project);
  const legacyProjects = { luna: { name: 'Luna' }, webmoon: { name: 'WebMoon' }, redhub: { name: 'Red Hub' } }, legacyLanes = [{ n: 1, key: 'luna', dir: path.join(dir, 'legacy'), role: 'coder', vendor: 'codex' }];
  const registry = createProjectRegistry({ file, legacyProjects, legacyLanes, isRunning: () => false, managedProviders: () => ['codex'], providerDetails: () => [{ id: 'codex', managed: true, available: true, auth: 'not-checked' }], createManagedCycle: input => createManagedCycleFiles({ ...input, findExecutable: () => 'fake-codex.exe' }) });
  return { dir, project, file, registry, legacyProjects, legacyLanes };
}
test('legacy project without a folder still exposes the directory of its status file', () => {
  const dir = fs.mkdtempSync(path.join(process.cwd(), '.tmp', 'registry-dir-'));
  const root = path.join(dir, 'AI-Assistant-Luna');
  fs.mkdirSync(path.join(root, '.dispatch'), { recursive: true });
  const statusFile = path.join(root, '.dispatch', 'status.json');
  fs.writeFileSync(statusFile, '{}');
  const file = path.join(dir, 'private', 'projects.json');
  const registry = createProjectRegistry({
    file,
    legacyProjects: { luna: { name: 'Луна', statusFile }, vabes: { name: 'Vabes', folder: path.join(dir, 'vabes.app') } },
    legacyLanes: [],
    isRunning: () => false,
    managedProviders: () => [],
    providerDetails: () => [],
  });
  const row = registry.status().projects.find((p) => p.key === 'luna');
  assert.equal(row.folder, root);
  const cfg = { projects: { luna: { name: 'Луна', statusFile } }, lanes: [] };
  assert.equal(registry.apply(cfg), true);
  assert.equal(cfg.projects.luna.folder, undefined);
});

test('status is read-only; user project CRUD preserves all legacy projects and real files', () => {
  const f = fixture(); assert.equal(f.registry.status().projects.length, 3); assert.ok(!fs.existsSync(path.dirname(f.file)));
  assert.equal(f.registry.create({ name: 'User project', key: 'user-project', folder: f.project }).ok, true); assert.equal(f.registry.status().projects.length, 4);
  assert.equal(f.registry.update({ key: 'user-project', name: 'Renamed' }).ok, true); assert.equal(f.registry.remove({ key: 'luna' }).errorCode, 'legacy-read-only');
  assert.equal(f.registry.remove({ key: 'user-project' }).filesDeleted, false); assert.ok(fs.statSync(f.project).isDirectory()); assert.equal(f.registry.status().projects.length, 3);
});
test('registry refuses system and home folders for new records', () => {
  const f = fixture();
  const windows = process.platform === 'win32'
    ? path.join(process.env.SystemRoot || 'C:\\Windows', 'System32')
    : '/etc';
  assert.equal(f.registry.create({ name: 'Bad', folder: windows }).ok, false);
  const home = process.env.USERPROFILE || process.env.HOME;
  if (home) assert.equal(f.registry.create({ name: 'Home', folder: home }).ok, false);
});

test('invalid paths, collisions and credential URLs never mutate saved preferences', () => {
  const f = fixture(); f.registry.create({ name: 'User', key: 'user', folder: f.project }); const before = fs.readFileSync(f.file, 'utf8');
  for (const input of [{ name: 'Other', key: 'luna', folder: f.project }, { name: 'Other', key: 'other', folder: f.project }, { name: 'No', folder: 'relative' }, { name: 'No', key: '../escape', folder: f.project }, { name: 'No', key: 'new-project', folder: path.dirname(f.project), repository: 'https://token:secret@example.test/private' }]) assert.equal(f.registry.create(input).ok, false);
  assert.equal(fs.readFileSync(f.file, 'utf8'), before);
});
test('existing cycle import creates a real monitor/control entry without launching or changing the cycle', () => {
  const f = fixture(); f.registry.create({ name: 'User', key: 'user', folder: f.project }); const cycle = path.join(f.dir, 'existing-cycle'); fs.mkdirSync(cycle); fs.writeFileSync(path.join(cycle, 'config.json'), '{}'); fs.writeFileSync(path.join(cycle, 'cursor-loop.ps1'), '# fixture'); const launcher = path.join(cycle, 'start.cmd'); fs.writeFileSync(launcher, '@echo off');
  const added = f.registry.importCycle({ project: 'user', provider: 'claude', role: 'architect', folder: cycle, launcher }); assert.equal(added.ok, true); assert.equal(added.startRequested, false);
  const config = { projects: f.legacyProjects, lanes: f.legacyLanes }; assert.equal(f.registry.apply(config), true); assert.equal(config.lanes.length, 2); assert.equal(config.lanes[1].launcher, launcher); assert.equal(config.lanes[1].imported, true);
  assert.deepEqual(fs.readdirSync(cycle).sort(), ['config.json', 'cursor-loop.ps1', 'start.cmd']); assert.equal(f.registry.importCycle({ project: 'user', provider: 'claude', role: 'architect', folder: cycle, launcher }).errorCode, 'cycle-exists');
});
test('managed creation is stopped and runnable through the bundled adapter, never auto-started', () => {
  const f = fixture(); f.registry.create({ name: 'User', key: 'user', folder: f.project });
  const added = f.registry.createCycle({ project: 'user', provider: 'codex', role: 'coder', prompt: 'Implement fixture feature', start: false }); assert.equal(added.ok, true); assert.equal(added.startRequested, false);
  const state = f.registry.status(), managed = state.projects.find(p => p.key === 'user').cycles[0]; assert.equal(managed.managed, true); assert.equal(managed.canStart, true); assert.equal(managed.connection, 'configured'); assert.ok(fs.existsSync(path.join(managed.folder, 'STOP'))); assert.ok(!fs.existsSync(path.join(managed.folder, 'loop.pid')));
  assert.equal(f.registry.createCycle({ project: 'user', provider: 'claude', role: 'coder' }).errorCode, 'managed-unavailable'); assert.deepEqual(fs.readdirSync(f.project), []);
  const result = f.registry.remove({ key: 'user' }); assert.equal(result.ok, true); assert.equal(result.filesDeleted, false); assert.ok(fs.existsSync(path.join(managed.folder, 'queue.md')));
});
test('malformed registry fails closed without overwriting it or changing legacy configuration', () => {
  const f = fixture(); fs.mkdirSync(path.dirname(f.file)); fs.writeFileSync(f.file, '{broken fixture');
  assert.equal(f.registry.status().errorCode, 'registry-read-error'); assert.equal(f.registry.create({ name: 'User', folder: f.project }).ok, false); assert.equal(fs.readFileSync(f.file, 'utf8'), '{broken fixture');
  const cfg = { projects: f.legacyProjects, lanes: f.legacyLanes }; assert.equal(f.registry.apply(cfg), false); assert.equal(cfg.lanes.length, 1);
});
test('folder picker is explicit, fixed-command, hidden-console and guarded against duplicate dialogs', async () => {
  let child, options, args; const pending = pickProjectFolder({ platform: 'win32', spawnImpl: (exe, argv, opts) => { assert.equal(exe, 'powershell.exe'); args = argv; options = opts; child = new EventEmitter(); child.stdout = new EventEmitter(); child.kill = () => {}; return child; } });
  assert.equal((await pickProjectFolder({ platform: 'win32' })).errorCode, 'picker-busy'); assert.equal(options.windowsHide, true); assert.ok(args.includes('-STA')); assert.ok(args.includes('Hidden'));
  const selected = path.join(process.cwd(), 'Папка с пробелами'); child.stdout.emit('data', Buffer.from(selected)); child.emit('close', 0); assert.deepEqual(await pending, { ok: true, path: selected, cancelled: false });
});
test('automatic keys disambiguate Cyrillic names without accepting duplicate folders', () => {
  const f = fixture(), second = path.join(f.dir, 'second-project'); fs.mkdirSync(second);
  const a = f.registry.create({ name: 'Первый', folder: f.project }), b = f.registry.create({ name: 'Второй', folder: second });
  assert.equal(a.ok, true); assert.equal(b.ok, true); assert.notEqual(a.key, b.key); assert.equal(f.registry.create({ name: 'Третий', folder: second }).errorCode, 'project-exists');
});

test('user registry overlay keeps lanes.json project metadata for monitor and plan', () => {
  const f = fixture();
  const dispatch = path.join(f.project, '.dispatch');
  fs.mkdirSync(dispatch);
  fs.writeFileSync(path.join(dispatch, 'status.json'), '{}');
  const legacyProjects = {
    ...f.legacyProjects,
    hub: {
      name: 'Hub',
      statusFile: path.join(dispatch, 'status.json'),
      questionsFile: path.join(f.project, 'BOARD.md'),
      claims: path.join(f.project, '.business'),
      mapDocs: [path.join(f.project, 'BOARD.md'), path.join(f.project, 'PLAN.md')],
    },
  };
  fs.mkdirSync(path.dirname(f.file), { recursive: true });
  fs.writeFileSync(f.file, JSON.stringify({
    version: 1,
    projects: [{ key: 'hub', name: 'Hub overlay', folder: f.project, repository: 'https://github.com/example/hub', createdAt: new Date().toISOString() }],
    cycles: [],
    nextLane: 1000,
  }, null, 2));
  const registry = createProjectRegistry({ file: f.file, legacyProjects, legacyLanes: f.legacyLanes, isRunning: () => false });
  assert.equal(registry.status().errorCode, null);
  const cfg = { projects: { ...legacyProjects }, lanes: [...f.legacyLanes] };
  assert.equal(registry.apply(cfg), true);
  assert.deepEqual(cfg.projects.hub.mapDocs, legacyProjects.hub.mapDocs);
  assert.equal(cfg.projects.hub.claims, legacyProjects.hub.claims);
  assert.equal(cfg.projects.hub.questionsFile, legacyProjects.hub.questionsFile);
  assert.equal(cfg.projects.hub.statusFile, legacyProjects.hub.statusFile);
  assert.equal(cfg.projects.hub.repository, 'https://github.com/example/hub');
});

test('user project stores icon, planning hero and system prompt', () => {
  const f = fixture();
  const created = f.registry.create({
    name: 'Plan UI',
    key: 'plan-ui',
    folder: f.project,
    icon: 'code',
    planningHero: '09-adam',
    systemPrompt: 'Follow Karkas methodology.',
  });
  assert.equal(created.ok, true);
  const row = f.registry.status().projects.find((p) => p.key === 'plan-ui');
  assert.equal(row.icon, 'code');
  assert.equal(row.planningHero, '09-adam');
  assert.equal(row.systemPrompt, 'Follow Karkas methodology.');
  assert.equal(
    f.registry.update({ key: 'plan-ui', planningHero: '', systemPrompt: 'Updated rules.' }).ok,
    true,
  );
  const updated = f.registry.status().projects.find((p) => p.key === 'plan-ui');
  assert.equal(updated.planningHero, '');
  assert.equal(updated.systemPrompt, 'Updated rules.');
  assert.equal(f.registry.create({ name: 'Bad', folder: path.join(f.dir, 'bad'), planningHero: 'xx' }).ok, false);
});

test('picker has an owned topmost dialog and explicit cancellation frees the wizard without a late result', async () => {
 let child,kills=0,args;const pending=pickProjectFolder({platform:'win32',spawnImpl:(exe,argv)=>{args=argv;child=new EventEmitter();child.stdout=new EventEmitter();child.kill=()=>kills++;return child;}});
 assert.match(args.at(-1),/TopMost=\$true/);assert.match(args.at(-1),/ShowDialog\(\$owner\)/);
 assert.deepEqual(cancelProjectFolder(),{ok:true,cancelled:true});assert.equal(kills,1);
 child.stdout.emit('data','late path');child.emit('close',0);assert.deepEqual(await pending,{ok:true,cancelled:true});
 const next=pickProjectFolder({platform:'win32',spawnImpl:()=>{child=new EventEmitter();child.stdout=new EventEmitter();child.kill=()=>{};return child;}});child.emit('close',0);assert.deepEqual(await next,{ok:true,cancelled:true});
});
