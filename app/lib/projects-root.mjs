/**
 * W196 / CHATS-PROJECTS-ROOT-1111 — the owner's «Папка проектов».
 * One folder that holds all projects (a full path on the host drive). The Orchestrator (Vabes)
 * workspace opens it as «Все проекты» in Files and Terminal. Pure helpers, no I/O beyond
 * stat/realpath through an injectable fs.
 */
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';

export const ALL_PROJECTS_SCOPE = 'all';
const MAX_HIDDEN = 50;
const MESSAGES = {
  'relative': ['Укажи полный путь к папке, не относительный.', 'Use a full folder path, not a relative one.'],
  'not-found': ['Такой папки нет.', 'This folder does not exist.'],
  'not-directory': ['Это файл, а нужна папка.', 'This is a file, not a folder.'],
  'drive-root': ['Корень диска выбрать нельзя: укажи папку с проектами.', 'A drive root is not allowed: pick the folder with your projects.'],
  'home': ['Домашнюю папку целиком выбрать нельзя: укажи папку с проектами.', 'The whole home folder is not allowed: pick the folder with your projects.'],
  'system': ['Системную папку выбрать нельзя.', 'A system folder is not allowed.'],
  'too-long': ['Путь слишком длинный.', 'The path is too long.'],
};

export function projectsRootMessage(error, language = 'ru') {
  const pair = MESSAGES[error] || MESSAGES['not-found'];
  return language === 'en' ? pair[1] : pair[0];
}

function pathFor(platform) {
  return platform === 'win32' ? path.win32 : path.posix;
}

function sameOrInside(P, base, target, insensitive) {
  if (!base) return false;
  const a = insensitive ? P.resolve(base).toLowerCase() : P.resolve(base);
  const b = insensitive ? P.resolve(target).toLowerCase() : P.resolve(target);
  const relative = P.relative(a, b);
  return relative === '' || (!relative.startsWith('..') && !P.isAbsolute(relative));
}

function systemFolders(platform, env, home, P) {
  if (platform === 'win32') {
    return [
      env.SystemRoot, env.windir, env.ProgramFiles, env['ProgramFiles(x86)'], env.ProgramW6432,
      env.ProgramData, env.APPDATA, env.LOCALAPPDATA, home && P.join(home, 'AppData'),
    ].filter(Boolean);
  }
  return ['/bin', '/boot', '/dev', '/etc', '/lib', '/lib64', '/proc', '/root', '/sbin', '/sys', '/usr', '/var',
    '/System', '/Library', '/Applications', '/private'];
}

/**
 * Validate an owner-supplied projects folder.
 * Empty input means «not set» and is valid.
 * @returns {{ ok: true, path: string } | { ok: false, error: string }}
 */
export function validateProjectsRoot(input, {
  platform = process.platform, env = process.env, home = os.homedir(), fsImpl = fs,
} = {}) {
  const P = pathFor(platform);
  const raw = String(input ?? '').trim().replace(/^["']+|["']+$/g, '').trim();
  if (!raw) return { ok: true, path: '' };
  if (raw.length > 1024) return { ok: false, error: 'too-long' };
  if (!P.isAbsolute(raw) || (platform === 'win32' && !/^[a-z]:[\\/]/i.test(raw) && !raw.startsWith('\\\\'))) {
    return { ok: false, error: 'relative' };
  }
  let real;
  try {
    real = fsImpl.realpathSync.native ? fsImpl.realpathSync.native(raw) : fsImpl.realpathSync(raw);
  } catch { return { ok: false, error: 'not-found' }; }
  let stat;
  try { stat = fsImpl.statSync(real); } catch { return { ok: false, error: 'not-found' }; }
  if (!stat.isDirectory()) return { ok: false, error: 'not-directory' };
  const resolved = P.resolve(real);
  const insensitive = platform === 'win32' || platform === 'darwin';
  if (resolved === P.parse(resolved).root) return { ok: false, error: 'drive-root' };
  if (home && (insensitive ? P.resolve(home).toLowerCase() === resolved.toLowerCase() : P.resolve(home) === resolved)) {
    return { ok: false, error: 'home' };
  }
  if (systemFolders(platform, env, home, P).some((base) => sameOrInside(P, base, resolved, insensitive))) {
    return { ok: false, error: 'system' };
  }
  return { ok: true, path: resolved };
}

/** Top-level folder names to hide under «Все проекты». Names only, never paths. */
export function normalizeHiddenNames(input) {
  const list = Array.isArray(input) ? input : String(input ?? '').split(/[,;\n]/);
  const out = [];
  const seen = new Set();
  for (const item of list) {
    const name = String(item ?? '').trim();
    if (!name || name === '.' || name === '..' || name.length > 120) continue;
    if (/[\u0000-\u001f<>:"/\\|?*]/.test(name)) continue;
    const key = name.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(name);
    if (out.length >= MAX_HIDDEN) break;
  }
  return out;
}

/** Stored settings → normalized workspace section. */
export function normalizeWorkspaceSettings(raw) {
  const value = raw && typeof raw === 'object' ? raw : {};
  return {
    projectsRoot: typeof value.projectsRoot === 'string' ? value.projectsRoot.trim() : '',
    hidden: normalizeHiddenNames(value.hidden || []),
  };
}

/**
 * Deepest common parent of the registered project folders, if it passes validation.
 * @param {Array<{ key: string, folder: string }>} folders
 */
export function suggestProjectsRoot(folders, options = {}) {
  const platform = options.platform || process.platform;
  const P = pathFor(platform);
  const insensitive = platform === 'win32' || platform === 'darwin';
  const list = (Array.isArray(folders) ? folders : [])
    .map((row) => String(row?.folder || '').trim())
    .filter((folder) => folder && P.isAbsolute(folder))
    .map((folder) => P.resolve(folder));
  if (!list.length) return '';
  const split = (folder) => {
    const { root } = P.parse(folder);
    return [root, ...folder.slice(root.length).split(P.sep).filter(Boolean)];
  };
  let common = split(P.dirname(list[0]));
  for (const folder of list.slice(1)) {
    const parts = split(P.dirname(folder));
    let i = 0;
    while (i < common.length && i < parts.length &&
      (insensitive ? common[i].toLowerCase() === parts[i].toLowerCase() : common[i] === parts[i])) i++;
    common = common.slice(0, i);
  }
  if (common.length < 2) return '';
  const candidate = P.join(...common);
  const check = validateProjectsRoot(candidate, options);
  return check.ok ? check.path : '';
}

/** Registered projects whose folder is not inside the projects folder. */
export function projectsOutsideRoot(root, folders, { platform = process.platform } = {}) {
  if (!root) return [];
  const P = pathFor(platform);
  const insensitive = platform === 'win32' || platform === 'darwin';
  return (Array.isArray(folders) ? folders : [])
    .filter((row) => row?.folder && P.isAbsolute(String(row.folder)) &&
      !sameOrInside(P, root, String(row.folder), insensitive))
    .map((row) => String(row.key));
}

/** Public view for the page: the full path is shown only in Settings. */
export function projectsRootStatus(workspace, folders, options = {}) {
  const P = pathFor(options.platform || process.platform);
  const ws = normalizeWorkspaceSettings(workspace);
  const check = ws.projectsRoot ? validateProjectsRoot(ws.projectsRoot, options) : { ok: true, path: '' };
  return {
    projectsRoot: ws.projectsRoot,
    name: ws.projectsRoot ? P.basename(ws.projectsRoot) : '',
    available: !!ws.projectsRoot && check.ok,
    error: ws.projectsRoot && !check.ok ? check.error : null,
    hidden: ws.hidden,
    suggested: suggestProjectsRoot(folders, options),
    outside: projectsOutsideRoot(ws.projectsRoot, folders, options),
  };
}
