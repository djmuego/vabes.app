import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { spawn } from 'node:child_process';
import { isKnownPlanningHeroId } from './lib/planning-compose-options.mjs';
import { validateProjectsRoot } from './lib/projects-root.mjs';
import { parseJsonDocument } from './lib/plan-model.mjs';
import { matchTaskToModule } from './lib/plan-project-tasks.mjs';
import { isManagedTaskProvider } from './lib/project-provider-registry.mjs';

const PROVIDERS = [{ id: 'claude', name: 'Claude Code' }, { id: 'codex', name: 'Codex' }, { id: 'cursor', name: 'Cursor' }, { id: 'gemini', name: 'Gemini CLI' }, { id: 'opencode', name: 'OpenCode' }];
const ROLES = ['architect', 'coder', 'reviewer'];
const FAILURES = {
  'invalid-project': 'Проверь название, ключ и папку проекта.', 'invalid-folder': 'Выбери существующую папку проекта или цикла.',
  'project-exists': 'Проект с таким ключом или папкой уже добавлен.', 'project-not-found': 'Проект не найден.', 'legacy-read-only': 'Этот проект задан основной конфигурацией. Его файлы и настройки сохранены.',
  'invalid-cycle': 'Для импорта нужны config.json, cursor-loop.ps1 и существующий лаунчер CMD, BAT или PS1.', 'cycle-exists': 'Этот цикл уже подключён.', 'cycle-not-found': 'Цикл не найден.',
  'invalid-provider': 'Выбери исполнителя и роль.', 'invalid-repository': 'Укажи адрес репозитория без паролей и токенов.',
  'cycle-running': 'Сначала останови цикл. Удаление записи не завершает процессы.', 'project-has-cycles': 'Перед сменой папки отключи связанные циклы.', 'managed-unavailable': 'Управляемый запуск этого исполнителя пока недоступен. Можно импортировать существующий цикл.',
  'invalid-assignment': 'Выбери модуль проекта и укажи задачу.',
  'registry-read-error': 'Не удалось прочитать личный список проектов. Файл не перезаписан.', 'registry-write-error': 'Не удалось сохранить личный список проектов.',
};
const fail = code => { throw Object.assign(new Error(FAILURES[code]), { code }); };
const samePath = value => path.resolve(value).toLocaleLowerCase('en-US');
function folder(value) {
  if (typeof value !== 'string' || !path.isAbsolute(value) || /[\x00-\x1f"]/.test(value)) fail('invalid-folder');
  const absolute = path.resolve(value);
  const policy = validateProjectsRoot(absolute);
  if (!policy.ok) fail('invalid-folder');
  try { if (absolute === path.parse(absolute).root || !fs.statSync(absolute).isDirectory()) fail('invalid-folder'); return fs.realpathSync.native(absolute); } catch { fail('invalid-folder'); }
}
function repository(value) {
  if (value == null || value === '') return '';
  if (typeof value !== 'string' || value.length > 300) fail('invalid-repository');
  if (/^git@[A-Za-z0-9.-]+:[\w./-]+(?:\.git)?$/.test(value)) return value;
  try { const url = new URL(value); if (url.protocol === 'https:' && !url.username && !url.password && !url.search && !url.hash) return url.href; } catch {}
  fail('invalid-repository');
}
const PROJECT_ICON_IDS = new Set([
  'app', 'web', 'code', 'mobile', 'store', 'finance', 'education', 'health', 'sport', 'music', 'game', 'travel', 'media', 'data', 'robot', 'tools',
]);
const PROJECT_ICON_RX = /^[a-z][a-z0-9-]{0,31}$/;
function projectIcon(value) {
  if (value == null || value === '') return '';
  if (typeof value !== 'string' || !PROJECT_ICON_RX.test(value) || !PROJECT_ICON_IDS.has(value)) fail('invalid-project');
  return value;
}
const legacyProjectFolder = legacy => {
  if (legacy?.folder && typeof legacy.folder === 'string' && path.isAbsolute(legacy.folder)) return path.resolve(legacy.folder);
  if (legacy?.statusFile && typeof legacy.statusFile === 'string') return path.dirname(path.dirname(path.resolve(legacy.statusFile)));
  return '';
};
function planningHero(value) {
  if (value == null || value === '') return '';
  const id = String(value).trim();
  if (!isKnownPlanningHeroId(id)) fail('invalid-project');
  return id;
}
function systemPrompt(value) {
  if (value == null || value === '') return '';
  if (typeof value !== 'string' || value.length > 12000) fail('invalid-project');
  return value.trim();
}
const slug = name => name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 48) || 'project';

function resolveCycleAssignment(input, project, projectFolder) {
  if (input.assignment === undefined) return { prompt: input.prompt };
  const { moduleId, taskId } = input.assignment || {};
  if (typeof moduleId !== 'string' || !moduleId || moduleId.length > 120 ||
      (taskId !== undefined && (typeof taskId !== 'string' || !taskId || taskId.length > 120)) ||
      (input.prompt !== undefined && typeof input.prompt !== 'string')) fail('invalid-assignment');
  const statusPath = project.statusFile || path.join(projectFolder, '.dispatch', 'status.json');
  const readDoc = file => {
    try {
      const document = parseJsonDocument(fs.readFileSync(file, 'utf8'));
      return document.ok ? document.value : null;
    } catch { return null; }
  };
  const plan = readDoc(path.join(path.dirname(statusPath), 'modules.json'));
  const modules = Array.isArray(plan?.modules) ? plan.modules : [];
  const module = modules.find(row => row && !row.hidden && row.id === moduleId);
  if (!module) fail('invalid-assignment');
  let taskText = '';
  if (taskId) {
    const status = readDoc(statusPath);
    const tasks = status?.tasks;
    if (!tasks || !Object.hasOwn(tasks, taskId) ||
        matchTaskToModule({ modules }, taskId)?.id !== moduleId) fail('invalid-assignment');
    taskText = 'Project task: ' + taskId + ' · ' + String(tasks[taskId]);
  } else if (!input.prompt?.trim()) fail('invalid-assignment');
  const moduleTitle = String(module.title || moduleId).slice(0, 240);
  const prompt = ['Project module: ' + moduleTitle + ' (' + moduleId + ')', taskText, input.prompt?.trim()]
    .filter(Boolean).join('\n');
  if (prompt.length > 2000) fail('invalid-assignment');
  return { assignment: { moduleId, moduleTitle, ...(taskId ? { taskId } : {}) }, prompt };
}

export function createProjectRegistry({ file, legacyProjects = {}, legacyLanes = [], now = () => Date.now(), createManagedCycle = null, managedProviders = () => [], providerDetails = () => [], isRunning = cycle => { try { const pid = Number(fs.readFileSync(path.join(cycle.folder, 'loop.pid'), 'utf8').trim()); if (!Number.isSafeInteger(pid) || pid < 1) return false; process.kill(pid, 0); return true; } catch (e) { return e.code === 'EPERM'; } } }) {
  const folderChangeWarnings = (key, previousFolder, data) => {
    if (!previousFolder) return [];
    const prev = samePath(previousFolder);
    const warnings = [];
    const underPrev = candidate => {
      if (!candidate) return false;
      const normalized = samePath(candidate);
      return normalized === prev || normalized.startsWith(prev + path.sep);
    };
    for (const lane of legacyLanes) {
      if (lane.key !== key) continue;
      const dir = lane.dir || lane.folder || '';
      const launcher = lane.launcher || '';
      if (underPrev(dir) || underPrev(launcher)) warnings.push({ kind: 'legacy-cycle', n: lane.n, name: lane.lane || lane.project || '', folder: dir, launcher });
    }
    for (const cycle of data.cycles) {
      if (cycle.project !== key) continue;
      const dir = cycle.folder || '';
      const launcher = cycle.launcher || '';
      if (underPrev(dir) || underPrev(launcher)) warnings.push({ kind: 'user-cycle', n: cycle.n, name: cycle.name || '', folder: dir, launcher });
    }
    return warnings;
  };
  const read = () => {
    let data; try { data = JSON.parse(fs.readFileSync(file, 'utf8').replace(/^\uFEFF/, '')); } catch (e) { if (e.code === 'ENOENT') return { version: 1, projects: [], cycles: [], nextLane: Math.max(1000, ...legacyLanes.map(l => Number(l.n) + 1)) }; fail('registry-read-error'); }
    if (!data || data.version !== 1 || !Array.isArray(data.projects) || !Array.isArray(data.cycles) || !Number.isSafeInteger(data.nextLane) || data.nextLane < 1) fail('registry-read-error');
    if (data.projects.some(p => !p || typeof p.key !== 'string' || !/^[a-z][a-z0-9-]{0,47}$/.test(p.key) || typeof p.name !== 'string' || typeof p.folder !== 'string' || !path.isAbsolute(p.folder)) || new Set(data.projects.map(p => p.key)).size !== data.projects.length) fail('registry-read-error');
    const keys = new Set([...Object.keys(legacyProjects), ...data.projects.map(p => p.key)]);
    if (data.cycles.some(c => !c || !keys.has(c.project) || !Number.isSafeInteger(c.n) || c.n < 1 || typeof c.id !== 'string' || typeof c.folder !== 'string' || !path.isAbsolute(c.folder) || !PROVIDERS.some(p => p.id === c.provider) || !ROLES.includes(c.role) || (c.model != null && typeof c.model !== 'string')) || new Set(data.cycles.map(c => c.n)).size !== data.cycles.length) fail('registry-read-error');
    return data;
  };
  const write = data => {
    const temporary = file + '.' + crypto.randomBytes(6).toString('hex') + '.tmp';
    try { fs.mkdirSync(path.dirname(file), { recursive: true, mode: 0o700 }); fs.writeFileSync(temporary, JSON.stringify(data, null, 2) + '\n', { encoding: 'utf8', mode: 0o600 }); fs.renameSync(temporary, file); }
    catch { try { fs.unlinkSync(temporary); } catch {} fail('registry-write-error'); }
  };
  const merged = data => {
    const projects = { ...legacyProjects };
    for (const project of data.projects) {
      const legacy = legacyProjects[project.key] || {};
      const base = {
        ...legacy,
        name: project.name || legacy.name || project.key,
        folder: project.folder,
        repository: project.repository ?? legacy.repository ?? '',
        icon: project.icon ?? legacy.icon ?? '',
        planningHero: project.planningHero ?? legacy.planningHero ?? legacy.architectHero ?? '',
        systemPrompt: project.systemPrompt ?? legacy.systemPrompt ?? '',
      };
      base.statusFile = legacy.statusFile || path.join(project.folder, '.dispatch', 'status.json');
      base.questionsFile = legacy.questionsFile || path.join(project.folder, '.dispatch', 'QUESTIONS.md');
      base.claims = legacy.claims || path.join(project.folder, '.dispatch', 'claims');
      base.mapDocs = Array.isArray(legacy.mapDocs) && legacy.mapDocs.length ? legacy.mapDocs : [];
      projects[project.key] = base;
    }
    const lanes = [...legacyLanes, ...data.cycles.filter(c => projects[c.project]).map(c => ({ n: c.n, key: c.project, project: projects[c.project].name, lane: c.name, role: c.role, vendor: c.provider, model: typeof c.model === 'string' ? c.model : '', letter: c.letter, dir: c.folder, launcher: c.launcher, imported: !c.managed, managed: c.managed === true, registryId: c.id, ...(c.assignment ? { assignment: c.assignment } : {}) }))];
    return { projects, lanes };
  };
  const status = () => {
    let data, errorCode = null; try { data = read(); } catch (e) { data = { projects: [], cycles: [] }; errorCode = e.code; }
    const user = new Map(data.projects.map(p => [p.key, p])); const combined = merged(data);
    const details = providerDetails();
    const projects = Object.entries(combined.projects).map(([key, project]) => {
      const legacy = legacyProjects[key];
      const resolvedFolder = project.folder || legacyProjectFolder(legacy) || '';
      const folderCheck = resolvedFolder ? validateProjectsRoot(resolvedFolder) : { ok: true };
      return {
        key,
        name: project.name || key,
        folder: resolvedFolder,
        repository: project.repository || '',
        icon: typeof project.icon === 'string' && project.icon ? project.icon : null,
        planningHero: typeof project.planningHero === 'string' && project.planningHero ? project.planningHero : '',
        systemPrompt: typeof project.systemPrompt === 'string' ? project.systemPrompt : '',
        source: user.has(key) ? 'user' : 'legacy',
        editable: user.has(key) || Object.hasOwn(legacyProjects, key),
        gitDetected: !!project.folder && fs.existsSync(path.join(project.folder, '.git')),
        folderPolicyWarning: folderCheck.ok ? null : folderCheck.error,
        cycles: combined.lanes.filter(l => l.key === key).map(l => {
          const detail = details.find(d => d.id === l.vendor);
          const connection = l.managed && detail?.connection === 'missing' ? 'missing' : 'configured';
          return {
            id: l.registryId || 'legacy-' + l.n,
            n: l.n,
            name: l.lane,
            provider: l.vendor,
            model: typeof l.model === 'string' ? l.model : '',
            role: l.role,
            folder: l.dir,
            launcher: l.launcher || '',
            source: l.registryId ? 'user' : 'legacy',
            ...(l.assignment ? { assignment: l.assignment } : {}),
            managed: !!l.managed,
            stopped: fs.existsSync(path.join(l.dir, 'STOP')),
            monitoring: true,
            canStart: l.managed ? fs.existsSync(path.join(l.dir, 'config.json')) : !!l.launcher && fs.existsSync(l.launcher),
            connection,
            connectionReason: connection === 'missing' ? (detail?.connectionReason || null) : null,
            editable: !!l.registryId && !!l.managed && !isRunning({ folder: l.dir }),
          };
        }),
      };
    });
    const supported = managedProviders();
  const providerRows = PROVIDERS.map(p => {
      const row = details.find(d => d.id === p.id) || {};
      const managed = isManagedTaskProvider(p.id);
      return {
        ...p,
        managed: managed && supported.includes(p.id),
        auth: 'not-checked',
        available: row.available !== false,
        connection: row.connection || (managed ? (row.available === false ? 'missing' : 'configured') : null),
        connectionReason: row.connectionReason || null,
        installed: row.installed ?? null,
      };
    });
    return { projects, providers: providerRows, roles: ROLES, errorCode, capabilities: { createProject: true, importExistingCycle: true, managedCycleCreation: !!createManagedCycle && supported.length > 0, supportedProviders: supported, folderPicker: process.platform === 'win32' } };
  };
  const result = extra => ({ ok: true, projectRegistry: status(), ...extra });
  const mutate = operation => { try { const data = read(), extra = operation(data); write(data); return result(extra); } catch (e) { return { ok: false, errorCode: FAILURES[e.code] ? e.code : 'invalid-project', message: FAILURES[e.code] || FAILURES['invalid-project'], projectRegistry: status() }; } };
  const create = input => mutate(data => {
    if (!input || typeof input.name !== 'string' || !input.name.trim() || input.name.trim().length > 80) fail('invalid-project');
    if (input.key !== undefined && typeof input.key !== 'string') fail('invalid-project');
    const name = input.name.trim(), root = folder(input.folder); let key = input.key || slug(name);
    if (typeof key !== 'string' || !/^[a-z][a-z0-9-]{0,47}$/.test(key)) fail('invalid-project');
    if (data.projects.some(p => samePath(p.folder) === samePath(root))) fail('project-exists');
    const userKeyTaken = (candidate) => data.projects.some(p => p.key === candidate);
    const slugTaken = (candidate) => Object.hasOwn(legacyProjects, candidate) || userKeyTaken(candidate);
    if (!input.key && slugTaken(key)) { const base = key.slice(0, 40); let suffix = 2; while (slugTaken(base + '-' + suffix)) suffix++; key = base + '-' + suffix; }
    if (userKeyTaken(key)) fail('project-exists');
    const record = { key, name, folder: root, repository: repository(input.repository), createdAt: new Date(now()).toISOString() };
    const icon = projectIcon(input.icon || 'app');
    if (icon) record.icon = icon;
    const hero = planningHero(input.planningHero);
    if (hero) record.planningHero = hero;
    const prompt = systemPrompt(input.systemPrompt);
    if (prompt) record.systemPrompt = prompt;
    data.projects.push(record); return { key };
  });
  const ensureEditableProject = (data, key) => {
    let project = data.projects.find(p => p.key === key);
    if (project) return project;
    const legacy = legacyProjects[key];
    if (!legacy) fail('project-not-found');
    const root = legacyProjectFolder(legacy);
    if (!root) fail('invalid-folder');
    project = { key, name: legacy.name || key, folder: root, createdAt: new Date(now()).toISOString() };
    const legacyIcon = legacy.icon ?? legacy.projectIcon;
    if (legacyIcon) {
      try { project.icon = projectIcon(legacyIcon); } catch { /* keep default empty */ }
    }
    data.projects.push(project);
    return project;
  };
  const update = input => mutate(data => {
    const key = input?.key;
    if (!key || typeof key !== 'string') fail('project-not-found');
    const project = ensureEditableProject(data, key);
    let folderWarning;
    if (input.name !== undefined) { if (typeof input.name !== 'string' || !input.name.trim() || input.name.trim().length > 80) fail('invalid-project'); project.name = input.name.trim(); }
    if (input.folder !== undefined) {
      const root = folder(input.folder);
      const previousFolder = project.folder;
      if (data.projects.some(p => p.key !== project.key && samePath(p.folder) === samePath(root))) fail('project-exists');
      if (samePath(root) !== samePath(previousFolder)) {
        folderWarning = folderChangeWarnings(key, previousFolder, data);
        project.folder = root;
      }
    }
    if (input.repository !== undefined) project.repository = repository(input.repository);
    if (input.icon !== undefined) {
      const icon = projectIcon(input.icon || '');
      if (icon) project.icon = icon;
      else delete project.icon;
    }
    if (input.planningHero !== undefined) {
      const hero = planningHero(input.planningHero);
      if (hero) project.planningHero = hero;
      else delete project.planningHero;
    }
    if (input.systemPrompt !== undefined) {
      const prompt = systemPrompt(input.systemPrompt);
      if (prompt) project.systemPrompt = prompt;
      else delete project.systemPrompt;
    }
    return folderWarning?.length ? { key: project.key, folderChangeWarning: folderWarning } : { key: project.key };
  });
  const remove = input => mutate(data => { const project = data.projects.find(p => p.key === input?.key); if (!project) fail(Object.hasOwn(legacyProjects, input?.key) ? 'legacy-read-only' : 'project-not-found'); if (data.cycles.some(c => c.project === project.key && isRunning(c))) fail('cycle-running'); data.projects = data.projects.filter(p => p.key !== project.key); data.cycles = data.cycles.filter(c => c.project !== project.key); return { removed: project.key, filesDeleted: false }; });
  const importCycle = input => mutate(data => {
    if (!Object.hasOwn(legacyProjects, input?.project) && !data.projects.some(p => p.key === input?.project)) fail('project-not-found');
    if (!PROVIDERS.some(p => p.id === input.provider) || !ROLES.includes(input.role)) fail('invalid-provider');
    if (input.start !== undefined && typeof input.start !== 'boolean') fail('invalid-cycle');
    const root = folder(input.folder); if ([...legacyLanes.map(l => l.dir), ...data.cycles.map(c => c.folder)].some(p => samePath(p) === samePath(root))) fail('cycle-exists');
    let launcher; try { launcher = path.resolve(input.launcher); if (!path.isAbsolute(input.launcher) || /[\x00-\x1f"%]/.test(input.launcher) || !/\.(cmd|bat|ps1)$/i.test(launcher) || !fs.statSync(launcher).isFile() || !fs.statSync(path.join(root, 'config.json')).isFile() || !fs.statSync(path.join(root, 'cursor-loop.ps1')).isFile()) fail('invalid-cycle'); } catch { fail('invalid-cycle'); }
    const id = crypto.randomUUID(), n = data.nextLane++, name = typeof input.name === 'string' && input.name.trim() ? input.name.trim().slice(0, 80) : PROVIDERS.find(p => p.id === input.provider).name + ' · ' + input.role;
    const cycle = { id, n, project: input.project, name, provider: input.provider, role: input.role, letter: input.role === 'architect' ? 'O' : input.role === 'reviewer' ? 'R' : 'C', folder: root, launcher, createdAt: new Date(now()).toISOString() };
    data.cycles.push(cycle); return { cycle: { id, n, canStart: true }, startRequested: input.start === true };
  });
  const createCycle = input => mutate(data => {
    const project = data.projects.find(p => p.key === input?.project) || legacyProjects[input?.project]; if (!project) fail('project-not-found');
    const provider = String(input?.provider || '').toLowerCase();
    if (!createManagedCycle || !isManagedTaskProvider(provider) || !managedProviders().includes(provider)) fail('managed-unavailable');
    const detail = providerDetails().find(d => d.id === provider);
    if (detail?.connection === 'missing' || detail?.available === false) fail('managed-unavailable');
    if (!ROLES.includes(input.role)) fail('invalid-provider');
    if (input.start !== undefined && typeof input.start !== 'boolean') fail('invalid-cycle');
    const model = typeof input.model === 'string' ? input.model : '';
    if (model && !/^[A-Za-z0-9_.:/-]{1,100}$/.test(model)) fail('invalid-provider');
    const projectFolder = project.folder || (project.statusFile ? path.dirname(path.dirname(project.statusFile)) : null); if (!projectFolder) fail('invalid-folder');
    const id = crypto.randomUUID(), n = data.nextLane++, name = typeof input.name === 'string' && input.name.trim() ? input.name.trim().slice(0, 80) : PROVIDERS.find(p => p.id === provider).name + ' · ' + input.role;
    const { assignment, prompt } = resolveCycleAssignment(input, project, projectFolder);
    const created = createManagedCycle({ id, directory: path.join(path.dirname(file), 'cycles', id), projectFolder: folder(projectFolder), provider, role: input.role, model, prompt, name });
    data.cycles.push({ id, n, project: input.project, name, provider, role: input.role, model, letter: input.role === 'architect' ? 'O' : input.role === 'reviewer' ? 'R' : 'C', folder: created.folder || created.directory, launcher: created.launcher || '', managed: true, ...(assignment ? { assignment } : {}), createdAt: new Date(now()).toISOString() });
    return { cycle: { id, n, canStart: true, managed: true, initialStopped: true }, startRequested: input.start === true };
  });
  const updateCycle = input => mutate(data => {
    const cycle = data.cycles.find(c => c.id === input?.id);
    if (!cycle || cycle.managed !== true) fail('cycle-not-found');
    if (isRunning(cycle)) fail('cycle-running');
    const provider = String((input.provider != null ? input.provider : cycle.provider) || '').toLowerCase();
    if (!createManagedCycle || !isManagedTaskProvider(provider) || !managedProviders().includes(provider)) fail('managed-unavailable');
    const detail = providerDetails().find(d => d.id === provider);
    if (detail?.connection === 'missing' || detail?.available === false) fail('managed-unavailable');
    const role = input.role != null ? input.role : cycle.role;
    if (!ROLES.includes(role)) fail('invalid-provider');
    const model = input.model !== undefined ? String(input.model || '') : (cycle.model || '');
    if (model && !/^[A-Za-z0-9_.:/-]{1,100}$/.test(model)) fail('invalid-provider');
    const beforeFolder = cycle.folder;
    const beforeRegistry = JSON.stringify(cycle);
    const project = data.projects.find(p => p.key === cycle.project) || legacyProjects[cycle.project];
    const projectFolder = project?.folder || (project?.statusFile ? path.dirname(path.dirname(project.statusFile)) : null);
    if (!projectFolder) fail('invalid-folder');
    try {
      const created = createManagedCycle({
        directory: cycle.folder,
        projectFolder: folder(projectFolder),
        provider,
        role,
        model,
        prompt: typeof input.prompt === 'string' ? input.prompt : '',
        name: typeof input.name === 'string' && input.name.trim() ? input.name.trim().slice(0, 80) : cycle.name,
      });
      if (input.name !== undefined && typeof input.name === 'string' && input.name.trim()) cycle.name = input.name.trim().slice(0, 80);
      cycle.provider = provider;
      cycle.role = role;
      cycle.model = model;
      cycle.letter = role === 'architect' ? 'O' : role === 'reviewer' ? 'R' : 'C';
      cycle.launcher = created.launcher || cycle.launcher;
    } catch (e) {
      cycle.folder = beforeFolder;
      Object.assign(cycle, JSON.parse(beforeRegistry));
      throw e;
    }
    return { cycle: { id: cycle.id, n: cycle.n } };
  });
  const removeCycle = input => mutate(data => { const cycle = data.cycles.find(c => c.id === input?.id); if (!cycle) fail('cycle-not-found'); if (isRunning(cycle)) fail('cycle-running'); data.cycles = data.cycles.filter(c => c.id !== input.id); return { removed: input.id, filesDeleted: false }; });
  const apply = config => { try { Object.assign(config, merged(read())); return true; } catch { return false; } };
  return { status, create, update, remove, importCycle, createCycle, updateCycle, removeCycle, apply };
}

let pickerBusy = false, pickerCancel = null;
export function cancelProjectFolder() { if (pickerCancel) pickerCancel(); return { ok: true, cancelled: true }; }
export async function pickProjectFolder({ spawnImpl = spawn, platform = process.platform } = {}) {
  if (platform !== 'win32') return { ok: false, errorCode: 'picker-unavailable', message: 'Выбери папку вручную.' };
  if (pickerBusy) return { ok: false, errorCode: 'picker-busy', message: 'Окно выбора папки уже открыто.' };
  pickerBusy = true;
  try {
    return await new Promise(resolve => {
      // A hidden console can hide or strand its first unowned modal window.
      // Give the actual picker an invisible, centered topmost GUI owner.
      const script = '[Console]::OutputEncoding=New-Object System.Text.UTF8Encoding($false);Add-Type -AssemblyName System.Windows.Forms;$owner=New-Object System.Windows.Forms.Form;$owner.Width=1;$owner.Height=1;$owner.Opacity=0;$owner.ShowInTaskbar=$false;$owner.TopMost=$true;$owner.StartPosition="CenterScreen";$dialog=New-Object System.Windows.Forms.FolderBrowserDialog;$dialog.Description="Vabes: select project or existing cycle folder";$dialog.ShowNewFolderButton=$false;try{$owner.Show();$owner.BringToFront();$owner.Activate();if($dialog.ShowDialog($owner) -eq [System.Windows.Forms.DialogResult]::OK){[Console]::Write($dialog.SelectedPath)}}finally{$dialog.Dispose();$owner.Close();$owner.Dispose()}';
      const child = spawnImpl('powershell.exe', ['-NoLogo', '-NoProfile', '-NonInteractive', '-STA', '-WindowStyle', 'Hidden', '-Command', script], { windowsHide: true, stdio: ['ignore', 'pipe', 'ignore'] });
      let output = '', finished = false; const done = result => { if (finished) return; finished = true; clearTimeout(timer); resolve(result); };
      const timer = setTimeout(() => { child.kill(); done({ ok: false, errorCode: 'picker-timeout', message: 'Выбор папки отменён по времени. Путь можно ввести вручную.' }); }, 65_000);
      pickerCancel = () => { done({ ok: true, cancelled: true }); child.kill(); };
      child.stdout.on('data', data => { output += data; if (output.length > 8192) { child.kill(); done({ ok: false, errorCode: 'picker-error' }); } });
      child.on('error', () => done({ ok: false, errorCode: 'picker-error', message: 'Не удалось открыть выбор папки.' }));
      child.on('close', code => done(code === 0 ? output.trim() ? { ok: true, path: output.trim(), cancelled: false } : { ok: true, cancelled: true } : { ok: false, errorCode: 'picker-error', message: 'Не удалось выбрать папку.' }));
    });
  } catch { return { ok: false, errorCode: 'picker-error', message: 'Не удалось открыть выбор папки.' }; } finally { pickerBusy = false; pickerCancel = null; }
}
