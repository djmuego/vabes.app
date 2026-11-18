/**
 * MCP scope of one architect chat call, as the Vabes MCP server enforces it (owner ruling
 * 2026-11-19). The server reads these variables for every tool call; a prompt cannot widen them.
 *
 * - The chief architect (thread `architect`) reads status, tasks and cycles of every project on
 *   the board; files and notes stay inside the projects selected for the chat, and the file
 *   tools are bound to the Vabes repository under the key `vabes`.
 * - Every other architect chat is bound to one project: status, tasks, cycles, files, notes and
 *   knowledge all belong to that key and to that key's registry folder, and to nothing else.
 */
import fs from 'node:fs';
import path from 'node:path';

const KEY = /^[a-z0-9_-]{1,64}$/i;
export const CHIEF_ARCHITECT_THREAD = 'architect';
export const CHIEF_HOME_PROJECT = 'vabes';

// The thread ids a chat can have, exactly as stored: lower case, no surrounding space.
const CHAT_THREAD = /^(?:architect|project-architect|lane-\d{1,4}|task-[a-z0-9][a-z0-9._-]{0,47}|agent-[a-z0-9][a-z0-9-]{3,64})$/;

/**
 * True for a missing thread or one in its exact stored form. Anything that only becomes a
 * thread id after trimming, case folding or string conversion is not a thread: code further
 * down the chat does such conversions, and a request must not reach another chat's session
 * or scope through them.
 */
export function chatThreadIsCanonical(thread) {
  return thread === undefined || thread === null || (typeof thread === 'string' && CHAT_THREAD.test(thread));
}

function boardPort(env) {
  const port = Number(env?.LOOPS_MONITOR_PORT);
  return Number.isInteger(port) && port > 0 && port <= 65535 ? { LOOPS_MONITOR_PORT: String(port) } : {};
}

/**
 * @param {{ thread?: string, scopeKeys?: string[], projectKey?: string | null, workdir?: string,
 *   repoRoot?: string, env?: Record<string, string | undefined> }} input
 *   `scopeKeys` and `projectKey` are registry keys resolved by the server; `workdir` is the
 *   registry folder of `projectKey`; `repoRoot` is the Vabes repository.
 * @returns {Record<string, string> | null} null when no safe scope exists: start no MCP server.
 */
export function architectMcpEnv({ thread, scopeKeys, projectKey, workdir, repoRoot, env = process.env } = {}) {
  if (thread === CHIEF_ARCHITECT_THREAD) {
    if (typeof repoRoot !== 'string' || !path.isAbsolute(repoRoot)) return null;
    const keys = [...new Set((Array.isArray(scopeKeys) ? scopeKeys : []).filter((key) => typeof key === 'string' && KEY.test(key)))];
    if (!keys.length) return null;
    return {
      VABES_MCP_ALLOWED_PROJECTS: keys.join(','),
      VABES_MCP_STATUS_PROJECTS: '*',
      VABES_MCP_WORKSPACE_PROJECT: CHIEF_HOME_PROJECT,
      VABES_MCP_KNOWLEDGE_ROOT: repoRoot,
      ...boardPort(env),
    };
  }
  if (typeof projectKey !== 'string' || !KEY.test(projectKey)) return null;
  if (typeof workdir !== 'string' || !path.isAbsolute(workdir)) return null;
  return {
    VABES_MCP_ALLOWED_PROJECTS: projectKey,
    VABES_MCP_STATUS_PROJECTS: projectKey,
    VABES_MCP_WORKSPACE_PROJECT: projectKey,
    VABES_MCP_KNOWLEDGE_ROOT: workdir,
    ...boardPort(env),
  };
}

/**
 * True when a call is bound to one project and the folder requested for it is not a usable
 * directory right now. Such a call must not start: any other folder under that project's key
 * would serve somebody else's files as the project's own. The chief chat and calls with no
 * project key are not bound; a call that requests no folder at all is not refused either, and
 * gets no scope from architectMcpEnv, so no MCP server.
 *
 * @param {{ thread?: string, projectKey?: string | null, workdir?: string, fsImpl?: typeof fs }} input
 */
export function projectFolderUnavailable({ thread, projectKey, workdir, fsImpl = fs } = {}) {
  if (thread === CHIEF_ARCHITECT_THREAD) return false;
  if (typeof projectKey !== 'string' || !KEY.test(projectKey)) return false;
  if (workdir === undefined || workdir === null || workdir === '') return false;
  if (typeof workdir !== 'string' || !path.isAbsolute(workdir)) return true;
  try { return !fsImpl.statSync(workdir).isDirectory(); } catch { return true; }
}

/**
 * Project selection of one architect chat, resolved against the registry (owner ruling
 * 2026-11-19). Keys are matched exactly: a display name, another letter case or a path is not a
 * key. The chief keeps the selected projects that exist and falls back to its home project; any
 * other chat is its own project and nothing else, whatever was selected.
 *
 * @param {{ thread?: string, project?: string, selectedKeys?: unknown, registryKeys: string[] }} input
 * @returns {{ ok: true, keys: string[] } | { ok: false, error: 'project-not-available' }}
 */
export function architectChatProjects({ thread, project, selectedKeys, registryKeys } = {}) {
  const known = new Set(Array.isArray(registryKeys) ? registryKeys : []);
  if (thread === CHIEF_ARCHITECT_THREAD) {
    const selected = (Array.isArray(selectedKeys) ? selectedKeys : []).filter((key) => typeof key === 'string' && known.has(key));
    const keys = selected.length ? [...new Set(selected)] : known.has(CHIEF_HOME_PROJECT) ? [CHIEF_HOME_PROJECT] : [];
    return keys.length ? { ok: true, keys } : { ok: false, error: 'project-not-available' };
  }
  return typeof project === 'string' && known.has(project)
    ? { ok: true, keys: [project] }
    : { ok: false, error: 'project-not-available' };
}
