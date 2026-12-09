/** GitHub read-only MCP preset (ported from Luna). */
import { existsSync } from 'node:fs';
import { execFile, spawnSync } from 'node:child_process';

export const GITHUB_MCP_COMMAND = 'github-mcp-server';
export const GITHUB_MCP_SECRET = 'GITHUB_MCP_TOKEN';
export const GITHUB_MCP_TOOLSETS = 'repos,pull_requests,actions';
export const GITHUB_MCP_READ_ONLY_FLAG = '--read-only';
export const GITHUB_MCP_WRITE_NAME_RE =
  /(?:^|_)(?:create|update|delete|remove|push|merge|publish|transfer|edit|set|add|write|send|pay)(?:_|$)/i;

/** @param {string} command */
export function isGithubMcpCommand(command) {
  const base = command.replace(/\\/g, '/').split('/').pop() ?? command;
  return base === GITHUB_MCP_COMMAND || base === `${GITHUB_MCP_COMMAND}.exe`;
}

/** @param {{ id?: string, label?: string, command?: string }} [opts] */
export function mcpGithubPreset(opts) {
  return {
    id: opts?.id ?? 'github',
    label: opts?.label ?? 'GitHub',
    command: opts?.command ?? GITHUB_MCP_COMMAND,
    args: ['stdio', GITHUB_MCP_READ_ONLY_FLAG, '--toolsets', GITHUB_MCP_TOOLSETS],
    locality: 'external',
    secretNames: [GITHUB_MCP_SECRET],
  };
}

/** @param {string} command @param {Record<string, string>} env */
export function enrichGithubMcpEnv(command, env) {
  if (!isGithubMcpCommand(command)) return env;
  const tok = env[GITHUB_MCP_SECRET];
  if (typeof tok === 'string' && tok.length > 0 && !env.GITHUB_PERSONAL_ACCESS_TOKEN) {
    return { ...env, GITHUB_PERSONAL_ACCESS_TOKEN: tok };
  }
  return env;
}

/**
 * @param {string} command
 * @param {{ exists?: (p: string) => boolean, which?: (command: string) => string|undefined }} [deps]
 */
const pathProbeCache = new Map();
const PATH_PROBE_TTL_MS = 10 * 60 * 1000;

function execFilePromise(file, args, options) {
  return new Promise((resolve, reject) => {
    execFile(file, args, options, (error, stdout, stderr) => {
      if (error) reject(error);
      else resolve({ stdout, stderr });
    });
  });
}

async function mcpCommandOnPathAsyncImpl(command, deps = {}) {
  const exists = deps.exists ?? existsSync;
  if (!command.trim()) return false;
  if (/[\\/]/.test(command) || /^[A-Za-z]:/.test(command)) return exists(command);
  if (deps.which) return Boolean(deps.which(command));
  const finder = process.platform === 'win32' ? 'where.exe' : 'which';
  try {
    const found = await execFilePromise(finder, [command], { encoding: 'utf8', timeout: 2_000, windowsHide: true });
    if (!found.stdout) return false;
    for (const line of found.stdout.split(/\r?\n/)) {
      const p = line.trim();
      if (p && exists(p)) return true;
    }
    return false;
  } catch {
    return false;
  }
}

/** Async PATH probe with a short-lived cache (AUD-03). */
export async function mcpCommandOnPathAsync(command, deps = {}) {
  const key = String(command || '').trim();
  if (!key) return false;
  const hit = pathProbeCache.get(key);
  if (hit && Date.now() - hit.at < PATH_PROBE_TTL_MS) return hit.ok;
  const ok = await mcpCommandOnPathAsyncImpl(command, deps);
  pathProbeCache.set(key, { ok, at: Date.now() });
  return ok;
}

export function clearMcpCommandOnPathCacheForTests() {
  pathProbeCache.clear();
}

export function mcpCommandOnPath(command, deps = {}) {
  const exists = deps.exists ?? existsSync;
  if (!command.trim()) return false;
  if (/[\\/]/.test(command) || /^[A-Za-z]:/.test(command)) return exists(command);
  if (deps.which) return Boolean(deps.which(command));
  const finder = process.platform === 'win32' ? 'where.exe' : 'which';
  const found = spawnSync(finder, [command], { encoding: 'utf8', timeout: 2_000, windowsHide: true });
  if (found.status !== 0 || !found.stdout) return false;
  for (const line of found.stdout.split(/\r?\n/)) {
    const p = line.trim();
    if (p && exists(p)) return true;
  }
  return false;
}

/** @param {string[]} toolNames */
export function githubMcpWriteNamedTools(toolNames) {
  return toolNames.filter((name) => GITHUB_MCP_WRITE_NAME_RE.test(name));
}
