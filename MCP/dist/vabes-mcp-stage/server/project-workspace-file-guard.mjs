/** Shared project-file path guard for the Chats file manager and read-only MCP access. */
import fs from 'node:fs/promises';
import path from 'node:path';

const HIDDEN = new Set(['.git', '.dispatch', '.agents', '.codex', '.aws', '.ssh', '.worktrees', '.npmrc', 'node_modules']);
const PROJECT = /^[a-z0-9_-]{1,64}$/i;
const MCP_ENTRIES = 200;
const MCP_READ_BYTES = 32 * 1024;
const MCP_TEXT_CHARS = 20_000;
const MCP_SECRET_NAME = /^(?:id_(?:rsa|ed25519|ecdsa)|credentials?(?:[._-]|$)|secrets?(?:[._-]|$)|passwords?(?:[._-]|$)|tokens?(?:[._-]|$)|private[._-]?key(?:[._-]|$)|service[._-]?account(?:[._-]|$)|client[._-]?secret(?:[._-]|$))/i;

export function validWorkspaceName(name) {
  if (typeof name !== 'string') return false;
  const lower = name.toLowerCase();
  return name.length > 0 && name.length <= 255 && !/[\u0000-\u001f\u007f<>:"/\\|?*]/.test(name) &&
    !/[. ]$/.test(name) && !HIDDEN.has(lower) && !/^\.env(?:\.|$)/i.test(name) &&
    !/^\.vabes-upload-|\.(?:pem|key|pfx|p12)$/i.test(name) &&
    !/^(?:con|prn|aux|nul|com[0-9¹²³]|lpt[0-9¹²³])(?:\.|$)/i.test(name);
}

export function withinWorkspace(root, target) {
  const relative = path.relative(root, target);
  return relative !== '..' && !relative.startsWith('..' + path.sep) && !path.isAbsolute(relative);
}

export async function locateWorkspacePath(root, parts) {
  let target = root;
  for (const part of parts) {
    target = path.join(target, part);
    if ((await fs.lstat(target)).isSymbolicLink()) throw Object.assign(new Error('invalid-path'), { code: 'invalid-path', status: 403 });
  }
  const real = await fs.realpath(target);
  if (!withinWorkspace(root, real)) throw Object.assign(new Error('invalid-path'), { code: 'invalid-path', status: 403 });
  return real;
}

function mcpError(code) {
  return Object.assign(new Error(code), { code });
}

function validMcpName(name) {
  return validWorkspaceName(name) && !name.startsWith('.') && !MCP_SECRET_NAME.test(name);
}

async function resolveMcpPath({ project, relativePath = '', env = process.env }) {
  const boundProject = String(env.VABES_MCP_WORKSPACE_PROJECT || 'vabes');
  const allowed = String(env.VABES_MCP_ALLOWED_PROJECTS || 'vabes');
  const allowedKeys = allowed.split(',').map(key => key.trim()).filter(Boolean);
  if (typeof project !== 'string' || !PROJECT.test(project) || project !== boundProject ||
      !(allowed === '*' || allowedKeys.includes(project))) throw mcpError('project-not-allowed');
  if (typeof relativePath !== 'string' || relativePath.length > 2048) throw mcpError('invalid-path');
  const parts = relativePath ? relativePath.split('/') : [];
  if (parts.some(part => !validMcpName(part))) throw mcpError('invalid-path');
  const configuredRoot = env.VABES_MCP_KNOWLEDGE_ROOT;
  if (configuredRoot && !path.isAbsolute(configuredRoot)) throw mcpError('workspace-unavailable');
  const root = await fs.realpath(configuredRoot || path.resolve(import.meta.dirname, '..', '..'));
  if (!(await fs.stat(root)).isDirectory()) throw mcpError('workspace-unavailable');
  let target;
  try { target = await locateWorkspacePath(root, parts); }
  catch (error) {
    if (error?.code === 'ENOENT') throw mcpError('not-found');
    throw mcpError('invalid-path');
  }
  return { root, target, parts };
}

/** List one directory in the explicitly bound and allowed project workspace. */
export async function listMcpWorkspaceFiles(input, options = {}) {
  const project = input?.project;
  const relativePath = input?.path ?? '';
  const { target } = await resolveMcpPath({ project, relativePath, env: options.env });
  if (!(await fs.stat(target)).isDirectory()) throw mcpError('not-a-directory');
  const entries = (await fs.readdir(target, { withFileTypes: true }))
    .filter(entry => validMcpName(entry.name) && (entry.isDirectory() || entry.isFile()))
    .map(entry => ({ name: entry.name, directory: entry.isDirectory() }))
    .sort((a, b) => Number(b.directory) - Number(a.directory) || a.name.localeCompare(b.name, undefined, { numeric: true }));
  return { project, path: relativePath, entries: entries.slice(0, MCP_ENTRIES), truncated: entries.length > MCP_ENTRIES };
}

/** Read a bounded UTF-8 prefix; binary, hidden and secret paths are excluded. */
export async function readMcpWorkspaceText(input, options = {}) {
  const project = input?.project;
  const relativePath = input?.path;
  if (typeof relativePath !== 'string' || !relativePath) throw mcpError('invalid-path');
  const { target } = await resolveMcpPath({ project, relativePath, env: options.env });
  const stat = await fs.stat(target);
  if (!stat.isFile()) throw mcpError('not-a-file');
  const handle = await fs.open(target, 'r');
  let bytesRead;
  let data;
  try {
    const buffer = Buffer.alloc(Math.min(stat.size, MCP_READ_BYTES));
    ({ bytesRead } = await handle.read(buffer, 0, buffer.length, 0));
    data = buffer.subarray(0, bytesRead);
  } finally { await handle.close(); }
  if (data.includes(0)) throw mcpError('text-only');
  let text;
  try {
    const decoder = new TextDecoder('utf-8', { fatal: true });
    text = decoder.decode(data, { stream: stat.size > bytesRead });
    if (stat.size <= bytesRead) text += decoder.decode();
  } catch { throw mcpError('text-only'); }
  return { project, path: relativePath, size: stat.size, text: text.slice(0, MCP_TEXT_CHARS),
    truncated: stat.size > bytesRead || text.length > MCP_TEXT_CHARS };
}
