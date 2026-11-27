import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';

function trimPath(value) {
  const raw = value == null ? '' : String(value).trim();
  return raw || '';
}

/** Default owl / state directory (VABES_OWL_DIR or %LOCALAPPDATA%\\Vabes). */
export function defaultOwlDir(env = process.env) {
  const fromEnv = trimPath(env.VABES_OWL_DIR);
  if (fromEnv) return path.resolve(fromEnv);
  const local = env.LOCALAPPDATA || path.join(os.homedir(), '.local', 'share');
  return path.join(local, 'Vabes');
}

function normalizeToolDirs(runtime = {}) {
  const raw = runtime.toolDirs;
  if (!Array.isArray(raw)) return [];
  return raw.map((entry) => trimPath(entry)).filter(Boolean).map((entry) => path.resolve(entry));
}

function workspaceProjectsRoot(workspace = {}) {
  const root = workspace.projectsRoot;
  return typeof root === 'string' ? root.trim() : '';
}

/**
 * Central path resolver for product code (AUD-19 item 1).
 * @param {{ appDir: string, env?: Record<string, string|undefined>, workspace?: object, runtime?: object }} input
 */
export function resolveVabesPaths({ appDir, env = process.env, workspace = {}, runtime = {} } = {}) {
  if (!appDir) throw new Error('appDir required');
  const codeRoot = path.resolve(appDir, '..');
  const owlDir = defaultOwlDir(env);
  const stateRaw = trimPath(env.VABES_STATE_ROOT);
  const stateRoot = stateRaw ? path.resolve(stateRaw) : owlDir;
  const projectsRoot = workspaceProjectsRoot(workspace);
  const toolDirs = normalizeToolDirs(runtime);
  const logsOverride = trimPath(env.LOGS_ROOT);
  let logsDir;
  if (logsOverride) {
    logsDir = path.resolve(logsOverride);
  } else if (projectsRoot) {
    logsDir = path.join(path.resolve(projectsRoot), 'logs');
  } else {
    logsDir = path.join(stateRoot, 'logs');
  }
  return Object.freeze({
    codeRoot,
    stateRoot,
    owlDir,
    logsDir,
    projectsRoot,
    toolDirs,
  });
}

/** Parent of codeRoot (e.g. owner's projects folder); used instead of a hard-coded drive. */
export function parentOfCodeRoot(codeRoot) {
  return path.dirname(path.resolve(codeRoot));
}

/** Workspace.projectsRoot from owl.json before the brain starts (AUD-19 item 5). */
export function readOwlWorkspaceForPaths(owlDir, { exists = fs.existsSync, readFile = fs.readFileSync } = {}) {
  const file = path.join(path.resolve(owlDir), 'owl.json');
  if (!exists(file)) return {};
  try {
    const raw = JSON.parse(readFile(file, 'utf8'));
    const pr = raw?.workspace?.projectsRoot;
    return typeof pr === 'string' && pr.trim() ? { projectsRoot: pr.trim() } : {};
  } catch {
    return {};
  }
}