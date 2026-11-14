/** Owner-declared MCP servers in gitignored config/mcp.local.json (ported from Luna I1). */
import { existsSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import { join } from 'node:path';

export const MCP_SERVER_CAP = 8;
export const MCP_TOOL_CAP = 32;
export const MCP_ENV_ALLOWLIST = Object.freeze([
  'PATH', 'Path', 'SYSTEMROOT', 'SystemRoot', 'TEMP', 'TMP', 'HOME', 'USERPROFILE', 'LANG', 'ComSpec',
]);

/** @typedef {'builtin'|'external'} McpServerLocality */
/**
 * @typedef {{
 *   id: string, label: string, command: string, args: string[],
 *   locality: McpServerLocality, secretNames?: string[],
 * }} McpServerConfig
 */

/** @param {string} configDir */
export function loadMcpConfig(configDir) {
  const file = join(configDir, 'mcp.local.json');
  if (!existsSync(file)) return { ok: true, servers: [] };
  let raw;
  try {
    raw = JSON.parse(readFileSync(file, 'utf8'));
  } catch {
    return { ok: false, reason: 'mcp.local.json is not valid JSON', servers: [] };
  }
  if (!Array.isArray(raw)) return { ok: false, reason: 'mcp.local.json must be a JSON array', servers: [] };
  if (raw.length > MCP_SERVER_CAP) {
    return { ok: false, reason: `не больше ${MCP_SERVER_CAP} MCP-серверов`, servers: [] };
  }
  /** @type {McpServerConfig[]} */
  const servers = [];
  const ids = new Set();
  for (let i = 0; i < raw.length; i += 1) {
    const parsed = parseOne(raw[i], i);
    if (typeof parsed === 'string') return { ok: false, reason: parsed, servers: [] };
    if (ids.has(parsed.id)) return { ok: false, reason: `duplicate mcp server id: ${parsed.id}`, servers: [] };
    ids.add(parsed.id);
    servers.push(parsed);
  }
  return { ok: true, servers };
}

/** @param {string} configDir @param {McpServerConfig[]} servers */
export function saveMcpConfig(configDir, servers) {
  if (servers.length > MCP_SERVER_CAP) return { ok: false, reason: `не больше ${MCP_SERVER_CAP} MCP-серверов` };
  const ids = new Set();
  for (let i = 0; i < servers.length; i += 1) {
    const parsed = parseOne(servers[i], i);
    if (typeof parsed === 'string') return { ok: false, reason: parsed };
    const s = parsed;
    if (ids.has(s.id)) return { ok: false, reason: `duplicate mcp server id: ${s.id}` };
    ids.add(s.id);
  }
  const body = servers.map((s) => ({
    id: s.id,
    label: s.label,
    command: s.command,
    args: s.args,
    locality: s.locality,
    ...(s.secretNames?.length ? { secretNames: s.secretNames } : {}),
  }));
  const target = join(configDir, 'mcp.local.json');
  const temporary = join(configDir, `.mcp.local.${process.pid}.${randomUUID()}.tmp`);
  try {
    if (!existsSync(configDir)) mkdirSync(configDir, { recursive: true });
    writeFileSync(temporary, `${JSON.stringify(body, null, 2)}\n`, { encoding: 'utf8', flag: 'wx', mode: 0o600 });
    renameSync(temporary, target);
  } catch {
    try { rmSync(temporary, { force: true }); } catch { /* preserve original error */ }
    return { ok: false, reason: 'mcp config save failed; previous config preserved' };
  }
  return { ok: true, servers };
}

/**
 * @param {string[]|undefined} secretNames
 * @param {(name: string) => string|undefined} getSecret
 * @param {NodeJS.ProcessEnv} [hostEnv]
 */
export function buildMcpChildEnv(secretNames, getSecret, hostEnv = process.env) {
  const env = {};
  for (const key of MCP_ENV_ALLOWLIST) {
    const value = hostEnv[key];
    if (typeof value === 'string' && value.length > 0) env[key] = value;
  }
  for (const name of secretNames ?? []) {
    const value = getSecret(name);
    if (typeof value === 'string' && value.length > 0) env[name] = value;
  }
  return env;
}

/** @param {unknown} raw @param {number} index */
function parseOne(raw, index) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return `server[${index}] must be an object`;
  const row = /** @type {Record<string, unknown>} */ (raw);
  if (typeof row.id !== 'string' || !row.id.trim()) return `server[${index}].id must be a non-empty string`;
  if (typeof row.label !== 'string' || !row.label.trim()) return `server[${index}].label must be a non-empty string`;
  if (typeof row.command !== 'string' || !row.command.trim()) return `server[${index}].command must be a non-empty string`;
  if (row.locality !== 'builtin' && row.locality !== 'external') {
    return `server[${index}].locality must be builtin|external`;
  }
  const args = row.args === undefined ? [] : row.args;
  if (!Array.isArray(args) || args.some((a) => typeof a !== 'string')) return `server[${index}].args must be string[]`;
  let secretNames;
  if (row.secretNames !== undefined) {
    if (!Array.isArray(row.secretNames) || row.secretNames.some((n) => typeof n !== 'string' || !n.trim())) {
      return `server[${index}].secretNames must be non-empty strings`;
    }
    secretNames = row.secretNames.map((n) => String(n).trim());
  }
  return {
    id: row.id.trim(),
    label: row.label.trim(),
    command: row.command.trim(),
    args: args.map(String),
    locality: /** @type {McpServerLocality} */ (row.locality),
    ...(secretNames ? { secretNames } : {}),
  };
}
