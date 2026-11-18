import test from 'node:test';
import assert from 'node:assert/strict';
import { projectRegistryProviderDetails, managedProviderIdsFromDetails } from './lib/project-provider-registry.mjs';
import fs from 'node:fs';
import path from 'node:path';
import { EventEmitter } from 'node:events';
import { createProjectRegistry, pickProjectFolder, cancelProjectFolder } from './project-registry.mjs';
import { createManagedCycleFiles } from './managed-loop.mjs';
fs.mkdirSync(path.join(process.cwd(), '.tmp'), { recursive: true });

function fixture() {
  const dir = fs.mkdtempSync(path.join(process.cwd(), '.tmp', 'registry-test-')), project = path.join(dir, 'selected-project'), file = path.join(dir, 'private', 'projects.json'); fs.mkdirSync(project);
  const lunaRoot = path.join(dir, 'luna-root');
  fs.mkdirSync(path.join(lunaRoot, '.dispatch'), { recursive: true });
  fs.writeFileSync(path.join(lunaRoot, '.dispatch', 'status.json'), '{}');
  const legacyProjects = {
    luna: { name: 'Luna', statusFile: path.join(lunaRoot, '.dispatch', 'status.json') },
    webmoon: { name: 'WebMoon' },
    redhub: { name: 'Red Hub' },
  };
  const legacyLanes = [{ n: 1, key: 'luna', dir: path.join(dir, 'legacy'), role: 'coder', vendor: 'codex' }];
  const executables = { cursor: 'fake-cursor.exe', codex: 'fake-codex.exe', claude: 'fake-claude.exe' };
  const providerDetails = () => Object.entries(executables).map(([id]) => ({ id, managed: true, available: true, connection: 'configured', auth: 'not-checked' }));
  const registry = createProjectRegistry({ file, legacyProjects, legacyLanes, isRunning: () => false, managedProviders: () => Object.keys(executables), providerDetails, createManagedCycle: input => createManagedCycleFiles({ ...input, findExecutable: id => executables[id] || null }) });
  return { dir, project, file, registry, legacyProjects, legacyLanes };
}
test('status is read-only; user project CRUD preserves all legacy projects and real files', () => {
  const f = fixture(); assert.equal(f.registry.status().projects.length, 3); assert.ok(!fs.existsSync(path.dirname(f.file)));
  assert.equal(f.registry.create({ name: 'User project', key: 'user-project', folder: f.project }).ok, true); assert.equal(f.registry.status().projects.length, 4);
  assert.equal(f.registry.update({ key: 'user-project', name: 'Renamed' }).ok, true);
  assert.equal(f.registry.remove({ key: 'webmoon' }).errorCode, 'legacy-read-only');
  assert.equal(f.registry.update({ key: 'luna', name: 'Luna overlay' }).ok, true);
  assert.equal(f.registry.status().projects.find(p => p.key === 'luna').name, 'Luna overlay');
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
  const claudeCycle = f.registry.createCycle({ project: 'user', provider: 'claude', role: 'coder', model: 'sonnet' });
  assert.equal(claudeCycle.ok, true);
  assert.equal(f.registry.status().projects.find(p => p.key === 'user').cycles.some(c => c.provider === 'claude' && c.model === 'sonnet'), true);
  assert.equal(f.registry.createCycle({ project: 'user', provider: 'gemini', role: 'coder' }).errorCode, 'managed-unavailable');
  assert.deepEqual(fs.readdirSync(f.project), []);
  const result = f.registry.remove({ key: 'user' }); assert.equal(result.ok, true); assert.equal(result.filesDeleted, false); assert.ok(fs.existsSync(path.join(managed.folder, 'lane-c-prompt.md')));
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

test('legacy project rename keeps key and writes minimal overlay', () => {
  const f = fixture();
  const legacyDir = path.join(f.dir, 'legacy-luna');
  fs.mkdirSync(legacyDir);
  const dispatch = path.join(legacyDir, '.dispatch');
  fs.mkdirSync(dispatch);
  fs.writeFileSync(path.join(dispatch, 'status.json'), '{}');
  const legacyProjects = {
    ...f.legacyProjects,
    luna: { name: 'Luna', statusFile: path.join(dispatch, 'status.json') },
  };
  const registry = createProjectRegistry({ file: f.file, legacyProjects, legacyLanes: f.legacyLanes, isRunning: () => false });
  const before = registry.status().projects.find((p) => p.key === 'luna');
  assert.equal(before.editable, true);
  assert.equal(before.source, 'legacy');
  const updated = registry.update({ key: 'luna', name: 'Luna renamed', icon: 'robot' });
  assert.equal(updated.ok, true);
  assert.equal(updated.key, 'luna');
  const raw = JSON.parse(fs.readFileSync(f.file, 'utf8'));
  assert.equal(raw.projects.length, 1);
  assert.equal(raw.projects[0].key, 'luna');
  assert.equal(raw.projects[0].name, 'Luna renamed');
  assert.equal(raw.projects[0].icon, 'robot');
  assert.deepEqual(Object.keys(raw.projects[0]).sort(), ['createdAt', 'folder', 'icon', 'key', 'name'].sort());
  const again = createProjectRegistry({ file: f.file, legacyProjects, legacyLanes: f.legacyLanes, isRunning: () => false });
  assert.equal(again.status().projects.find((p) => p.key === 'luna').name, 'Luna renamed');
});

test('folder change warns about legacy and user cycle paths without rewriting them', () => {
  const f = fixture();
  const oldRoot = path.join(f.dir, 'project-old');
  const newRoot = path.join(f.dir, 'project-new');
  fs.mkdirSync(oldRoot);
  fs.mkdirSync(newRoot);
  const legacyCycleDir = path.join(oldRoot, 'cycle-legacy');
  const userCycleDir = path.join(oldRoot, 'cycle-user');
  fs.mkdirSync(legacyCycleDir);
  fs.mkdirSync(userCycleDir);
  const legacyLauncher = path.join(legacyCycleDir, 'start.cmd');
  const userLauncher = path.join(userCycleDir, 'start.cmd');
  fs.writeFileSync(legacyLauncher, '@echo off');
  fs.writeFileSync(userLauncher, '@echo off');
  fs.writeFileSync(path.join(userCycleDir, 'config.json'), '{}');
  fs.writeFileSync(path.join(userCycleDir, 'cursor-loop.ps1'), '# fixture');
  const legacyProjects = {
    hub: { name: 'Hub', statusFile: path.join(oldRoot, '.dispatch', 'status.json') },
  };
  fs.mkdirSync(path.join(oldRoot, '.dispatch'));
  fs.writeFileSync(path.join(oldRoot, '.dispatch', 'status.json'), '{}');
  const legacyLanes = [{ n: 1, key: 'hub', dir: legacyCycleDir, launcher: legacyLauncher, lane: 'Legacy', role: 'coder', vendor: 'codex' }];
  const registry = createProjectRegistry({ file: f.file, legacyProjects, legacyLanes, isRunning: () => false });
  const imported = registry.importCycle({ project: 'hub', provider: 'claude', role: 'architect', folder: userCycleDir, launcher: userLauncher, name: 'Imported' });
  assert.equal(imported.ok, true);
  const lanesBefore = JSON.stringify(legacyLanes);
  const cyclesBefore = JSON.stringify(JSON.parse(fs.readFileSync(f.file, 'utf8')).cycles);
  const result = registry.update({ key: 'hub', folder: newRoot });
  assert.equal(result.ok, true);
  const warnings = result.folderChangeWarning;
  assert.equal(warnings.length, 2);
  const legacyWarn = warnings.find((w) => w.kind === 'legacy-cycle');
  const userWarn = warnings.find((w) => w.kind === 'user-cycle');
  assert.ok(legacyWarn);
  assert.ok(userWarn);
  assert.equal(legacyWarn.folder, legacyCycleDir);
  assert.equal(legacyWarn.launcher, legacyLauncher);
  assert.equal(userWarn.folder, userCycleDir);
  assert.equal(userWarn.launcher, userLauncher);
  assert.equal(JSON.stringify(legacyLanes), lanesBefore);
  assert.equal(JSON.stringify(JSON.parse(fs.readFileSync(f.file, 'utf8')).cycles), cyclesBefore);
  assert.equal(registry.status().projects.find((p) => p.key === 'hub').folder, newRoot);
});

test('legacy projects stay editable but not removable from the dashboard list model', () => {
  const f = fixture();
  const legacy = f.registry.status().projects.find((p) => p.key === 'luna');
  assert.equal(legacy.source, 'legacy');
  assert.equal(legacy.editable, true);
  assert.equal(f.registry.remove({ key: 'luna' }).errorCode, 'legacy-read-only');
});

test('updateCycle keeps prompt, rejects missing provider on update, and allows cooldown', () => {
  const f = fixture();
  f.registry.create({ name: 'User', key: 'user', folder: f.project });
  const created = f.registry.createCycle({ project: 'user', provider: 'codex', role: 'coder', model: 'gpt-6-luna', prompt: 'KEEP ME' });
  const id = created.cycle.id;
  const cycleDir = JSON.parse(fs.readFileSync(f.file, 'utf8')).cycles.find(c => c.id === id).folder;
  assert.match(fs.readFileSync(path.join(cycleDir, 'lane-c-prompt.md'), 'utf8'), /KEEP ME/);
  const providerHealth = {
    codex: { installed: true, blockedUntil: new Date(Date.now() + 60_000).toISOString() },
    claude: { installed: true },
    cursor: { installed: true },
  };
  const providerDetails = () => projectRegistryProviderDetails(providerHealth);
  const cooldown = createProjectRegistry({
    file: f.file,
    legacyProjects: f.legacyProjects,
    legacyLanes: f.legacyLanes,
    isRunning: () => false,
    managedProviders: () => managedProviderIdsFromDetails(providerDetails()),
    providerDetails,
    createManagedCycle: input => createManagedCycleFiles({ ...input, findExecutable: id2 => (id2 === 'codex' || id2 === 'claude' ? 'fake.exe' : null) }),
  });
  assert.equal(cooldown.updateCycle({ id, model: 'm2' }).ok, true);
  assert.match(fs.readFileSync(path.join(cycleDir, 'lane-c-prompt.md'), 'utf8'), /KEEP ME/);
  const missing = createProjectRegistry({
    file: f.file,
    legacyProjects: f.legacyProjects,
    legacyLanes: f.legacyLanes,
    isRunning: () => false,
    managedProviders: () => ['claude'],
    providerDetails: () => [{ id: 'claude', managed: true, available: true, connection: 'missing' }],
    createManagedCycle: input => createManagedCycleFiles({ ...input, findExecutable: () => 'fake.exe' }),
  });
  const before = fs.readFileSync(path.join(cycleDir, 'config.json'), 'utf8');
  assert.equal(missing.updateCycle({ id, provider: 'claude' }).errorCode, 'managed-unavailable');
  assert.equal(fs.readFileSync(path.join(cycleDir, 'config.json'), 'utf8'), before);
});

test('managed creation rejects missing provider and updateCycle only when stopped', () => {
  const f = fixture();
  f.registry.create({ name: 'User', key: 'user', folder: f.project });
  const missing = createProjectRegistry({
    file: f.file,
    legacyProjects: f.legacyProjects,
    legacyLanes: f.legacyLanes,
    isRunning: () => false,
    managedProviders: () => ['codex'],
    providerDetails: () => [{ id: 'codex', managed: true, available: false, connection: 'missing', connectionReason: 'CLI missing' }],
    createManagedCycle: input => createManagedCycleFiles({ ...input, findExecutable: () => 'fake-codex.exe' }),
  });
  assert.equal(missing.createCycle({ project: 'user', provider: 'codex', role: 'coder' }).errorCode, 'managed-unavailable');
  const created = f.registry.createCycle({ project: 'user', provider: 'codex', role: 'coder', model: 'gpt-6-luna' });
  assert.equal(created.ok, true);
  const id = created.cycle.id;
  const running = createProjectRegistry({
    file: f.file,
    legacyProjects: f.legacyProjects,
    legacyLanes: f.legacyLanes,
    isRunning: c => c.id === id,
    managedProviders: () => ['codex', 'claude'],
    providerDetails: () => [{ id: 'codex', managed: true, available: true, connection: 'configured' }, { id: 'claude', managed: true, available: true, connection: 'configured' }],
    createManagedCycle: input => createManagedCycleFiles({ ...input, findExecutable: id2 => (id2 === 'codex' || id2 === 'claude' ? 'fake.exe' : null) }),
  });
  assert.equal(running.updateCycle({ id, provider: 'claude', model: 'sonnet' }).errorCode, 'cycle-running');
  const stopped = createProjectRegistry({
    file: f.file,
    legacyProjects: f.legacyProjects,
    legacyLanes: f.legacyLanes,
    isRunning: () => false,
    managedProviders: () => ['codex', 'claude'],
    providerDetails: () => [{ id: 'codex', managed: true, available: true, connection: 'configured' }, { id: 'claude', managed: true, available: true, connection: 'configured' }],
    createManagedCycle: input => createManagedCycleFiles({ ...input, findExecutable: id2 => (id2 === 'codex' || id2 === 'claude' ? 'fake.exe' : null) }),
  });
  const updated = stopped.updateCycle({ id, provider: 'claude', model: 'sonnet' });
  assert.equal(updated.ok, true);
  const cycle = stopped.status().projects.find(p => p.key === 'user').cycles.find(c => c.id === id);
  assert.equal(cycle.provider, 'claude');
  assert.equal(cycle.model, 'sonnet');
});

test('invalid icon id is rejected without mutating registry file', () => {
  const f = fixture();
  f.registry.create({ name: 'User', key: 'user', folder: f.project });
  const before = fs.readFileSync(f.file, 'utf8');
  assert.equal(f.registry.update({ key: 'user', icon: 'not-a-real-icon' }).ok, false);
  assert.equal(fs.readFileSync(f.file, 'utf8'), before);
});

test('picker has an owned topmost dialog and explicit cancellation frees the wizard without a late result', async () => {
 let child,kills=0,args;const pending=pickProjectFolder({platform:'win32',spawnImpl:(exe,argv)=>{args=argv;child=new EventEmitter();child.stdout=new EventEmitter();child.kill=()=>kills++;return child;}});
 assert.match(args.at(-1),/TopMost=\$true/);assert.match(args.at(-1),/ShowDialog\(\$owner\)/);
 assert.deepEqual(cancelProjectFolder(),{ok:true,cancelled:true});assert.equal(kills,1);
 child.stdout.emit('data','late path');child.emit('close',0);assert.deepEqual(await pending,{ok:true,cancelled:true});
 const next=pickProjectFolder({platform:'win32',spawnImpl:()=>{child=new EventEmitter();child.stdout=new EventEmitter();child.kill=()=>{};return child;}});child.emit('close',0);assert.deepEqual(await next,{ok:true,cancelled:true});
});
