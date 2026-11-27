import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { MANAGED_TASK_PROVIDERS, isManagedTaskProvider } from './project-provider-registry.mjs';

const TOOL_DIRS = { cursor: 'cursor-loop', codex: 'codex-loop', claude: 'claude-sonnet-loop' };
export const PROMPT_FILES = { cursor: 'lane-k-prompt.md', codex: 'lane-c-prompt.md', claude: 'iteration-prompt.md' };
const MANAGED_ARTIFACTS = ['config.json', 'cursor-loop.ps1', 'start-cycle.cmd', 'STOP'];
const ROLES = new Set(['architect', 'coder', 'reviewer']);
const MODEL_RX = /^[A-Za-z0-9][A-Za-z0-9_.:/-]{0,99}$/;
const error = code => Object.assign(new Error(code), { code });
const PLACEHOLDER_RX = /^# Cycle prompt[\s\S]*Work in the registered project folder only\.\s*$/;

export function defaultAppRoot(fromMeta = import.meta.url) {
  return path.resolve(path.dirname(fileURLToPath(fromMeta)), '..', '..');
}

function readJson(file) {
  return JSON.parse(fs.readFileSync(file, 'utf8').replace(/^\uFEFF/, ''));
}

function replaceWorkdirInArgs(args, templateWorkdir, projectFolder) {
  if (!Array.isArray(args)) return args;
  const from = path.resolve(String(templateWorkdir || '')).toLowerCase();
  const to = projectFolder;
  const mapArg = (arg) => {
    if (typeof arg !== 'string') return arg;
    try {
      if (path.resolve(arg).toLowerCase() === from) return to;
    } catch { /* not a path */ }
    if (arg === templateWorkdir) return to;
    if (templateWorkdir && arg.includes(templateWorkdir)) return arg.split(templateWorkdir).join(to);
    const legacyRoot = defaultAppRoot();
    if (arg.toLowerCase().includes(legacyRoot.toLowerCase())) {
      return arg.split(legacyRoot).join(to);
    }
    return arg;
  };
  return args.map(mapArg);
}

export function buildCycleConfigFromTemplate(template, { projectFolder, provider, role, model, name }) {
  const templateWorkdir = template.workdir || '';
  const config = {
    version: 1,
    managed: true,
    provider,
    role,
    projectFolder,
    workdir: projectFolder,
    name: typeof name === 'string' ? name.slice(0, 80) : '',
    command: template.command,
    args: replaceWorkdirInArgs(template.args, templateWorkdir, projectFolder),
    model: typeof model === 'string' && model ? model : (template.model || ''),
    iterationTimeoutMinutes: template.iterationTimeoutMinutes ?? 40,
    pauseBetweenIterationsSeconds: template.pauseBetweenIterationsSeconds ?? 60,
    idlePauseMinutes: template.idlePauseMinutes ?? 30,
    maxConsecutiveFailures: template.maxConsecutiveFailures ?? 3,
    maxIterations: template.maxIterations ?? 1000,
    dailyMaxIterations: template.dailyMaxIterations ?? 80,
    capSince: new Date().toISOString(),
    idleBaseMinutes: template.idleBaseMinutes ?? 30,
  };
  if (template.strongModel) config.strongModel = template.strongModel;
  if (template.promptViaStdin != null) config.promptViaStdin = template.promptViaStdin;
  if (template.sandbox) config.sandbox = template.sandbox;
  return config;
}

function mergePreservedConfig(config, previous) {
  if (!previous || typeof previous !== 'object') return config;
  const out = { ...config };
  for (const [key, value] of Object.entries(previous)) {
    if (!(key in out)) out[key] = value;
  }
  return out;
}

export function readManagedCyclePrompt(folder, provider) {
  const ordered = provider && PROMPT_FILES[provider]
    ? [PROMPT_FILES[provider], ...Object.values(PROMPT_FILES).filter(name => name !== PROMPT_FILES[provider])]
    : Object.values(PROMPT_FILES);
  for (const name of ordered) {
    const file = path.join(folder, name);
    try {
      if (!fs.existsSync(file)) continue;
      const text = fs.readFileSync(file, 'utf8').trim();
      if (!text || PLACEHOLDER_RX.test(text)) continue;
      return text;
    } catch { /* unreadable */ }
  }
  return '';
}

export function snapshotManagedCycleFolder(folder) {
  const snap = {};
  for (const name of [...MANAGED_ARTIFACTS, ...Object.values(PROMPT_FILES)]) {
    const file = path.join(folder, name);
    if (fs.existsSync(file)) snap[name] = fs.readFileSync(file);
  }
  return snap;
}

export function restoreManagedCycleFolder(folder, snap) {
  const managed = [...MANAGED_ARTIFACTS, ...Object.values(PROMPT_FILES)];
  for (const name of managed) {
    const file = path.join(folder, name);
    if (snap && Object.hasOwn(snap, name)) fs.writeFileSync(file, snap[name]);
    else if (fs.existsSync(file)) fs.unlinkSync(file);
  }
}

/**
 * @param {{ directory: string, projectFolder: string, provider: string, role: string, model?: string, prompt?: string, name?: string, appRoot?: string, findExecutable?: (provider: string) => string|null, mergeConfig?: object }} input
 */
export function materializeManagedCycle(input) {
  const provider = String(input.provider || '').toLowerCase();
  if (!isManagedTaskProvider(provider) || !ROLES.has(input.role)) throw error('invalid-provider');
  if (!input.findExecutable?.(provider)) throw error('managed-unavailable');
  const directory = path.resolve(input.directory);
  const projectFolder = path.resolve(input.projectFolder);
  const model = typeof input.model === 'string' ? input.model : '';
  const prompt = typeof input.prompt === 'string' ? input.prompt : '';
  if (model && !MODEL_RX.test(model)) throw error('invalid-cycle');
  if (prompt.length > 2000) throw error('invalid-cycle');
  if (!path.isAbsolute(directory) || !path.isAbsolute(projectFolder) || !fs.statSync(projectFolder).isDirectory()) throw error('invalid-cycle');

  const appRoot = path.resolve(input.appRoot || defaultAppRoot());
  const toolDir = path.join(appRoot, 'tools', TOOL_DIRS[provider]);
  const template = readJson(path.join(toolDir, 'config.json'));
  const loopScript = fs.readFileSync(path.join(toolDir, 'cursor-loop.ps1'), 'utf8');
  const promptName = PROMPT_FILES[provider];

  if (!fs.existsSync(directory)) {
    fs.mkdirSync(path.dirname(directory), { recursive: true, mode: 0o700 });
    fs.mkdirSync(directory, { recursive: false, mode: 0o700 });
  }
  fs.mkdirSync(path.join(directory, 'logs'), { recursive: true });

  let config = buildCycleConfigFromTemplate(template, {
    projectFolder,
    provider,
    role: input.role,
    model,
    name: input.name || '',
  });
  config = mergePreservedConfig(config, input.mergeConfig);

  fs.writeFileSync(path.join(directory, 'config.json'), `${JSON.stringify(config, null, 2)}\n`, { mode: 0o600 });
  fs.writeFileSync(path.join(directory, 'cursor-loop.ps1'), loopScript, { mode: 0o600 });
  const promptBody = prompt.trim()
    ? `${prompt.trim()}\n`
    : `# Cycle prompt\n\nWork in the registered project folder only.\n`;
  fs.writeFileSync(path.join(directory, promptName), promptBody, { mode: 0o600 });
  fs.writeFileSync(path.join(directory, 'STOP'), 'not started — use the Vabes start button\n', { mode: 0o600 });

  const launcher = path.join(directory, 'start-cycle.cmd');
  const ps1 = path.join(directory, 'cursor-loop.ps1');
  fs.writeFileSync(launcher, `@echo off\r\npowershell.exe -NoLogo -NoProfile -NonInteractive -WindowStyle Hidden -ExecutionPolicy Bypass -File "${ps1.replace(/"/g, '""')}"\r\n`, { mode: 0o600 });

  return { folder: directory, launcher, provider: config.provider, managedRunner: 'ps1' };
}

export function rematerializeManagedCycle(input) {
  const folder = path.resolve(input.directory || input.folder);
  const configPath = path.join(folder, 'config.json');
  const previous = fs.existsSync(configPath) ? readJson(configPath) : {};
  const snap = snapshotManagedCycleFolder(folder);
  const prompt = typeof input.prompt === 'string'
    ? input.prompt
    : readManagedCyclePrompt(folder, previous.provider || input.provider);
  try {
    return materializeManagedCycle({
      ...input,
      directory: folder,
      name: input.name ?? previous.name ?? '',
      prompt,
      mergeConfig: previous,
    });
  } catch (e) {
    restoreManagedCycleFolder(folder, snap);
    throw e;
  }
}

export { MANAGED_TASK_PROVIDERS };