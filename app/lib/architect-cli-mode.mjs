import path from 'node:path';
import { fileURLToPath } from 'node:url';

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const MCP_BUILTIN_SERVER = path.join(REPO_ROOT, 'app', 'lib', 'vabes-mcp-builtin-server.mjs');

export const VABES_MCP_READ_TOOL_NAMES = Object.freeze([
  'vabes_connection_check',
  'vabes_board_status',
  'vabes_project_tasks',
  'vabes_cycle_status',
  'vabes_workspace_list',
  'vabes_workspace_read_text',
  'vabes_search_knowledge',
  'vabes_read_knowledge',
]);

// HOTFIX 2026-11-18 (owner order via chief architect): Claude Code names MCP tools `mcp__<server>__<tool>`.
// The bare names never matched, so with prompts disabled every Vabes MCP call was denied.
// Server key `vabes` comes from architect-mcp-config.mjs.
export const VABES_MCP_TOOL_PREFIX = 'mcp__vabes__';
export const VABES_MCP_SERVER_RULE = 'mcp__vabes';

/** @param {unknown} mode */
export function normalizeArchitectMode(mode) {
  const id = String(mode || 'advice').toLowerCase();
  return id === 'work' ? 'work' : 'advice';
}

/**
 * @param {{ channel: string, mode?: string, mcpConfigPath?: string }} input
 */
export function buildArchitectChannelArgs(input = {}) {
  const channel = String(input.channel || 'cursor').toLowerCase();
  const mode = normalizeArchitectMode(input.mode);
  const mcpConfig = input.mcpConfigPath ? String(input.mcpConfigPath) : '';
  const modelOverride = input.architectModel ? String(input.architectModel).trim() : '';
  if (channel === 'claude') {
    if (mode === 'work') {
      const work = [
        '--permission-mode', 'auto',
        '--permission-prompts', 'none',
        '--strict-mcp-config',
        ...(mcpConfig ? ['--mcp-config', mcpConfig] : []),
        '--setting-sources', 'project,local',
        '--allowedTools', VABES_MCP_SERVER_RULE,
      ];
      return modelOverride ? [...work, '--model', modelOverride] : work;
    }
    const advice = [
      '--restricted',
      '--permission-prompts', 'none',
      '--strict-mcp-config',
      ...(mcpConfig ? ['--mcp-config', mcpConfig] : []),
      '--allowedTools', VABES_MCP_READ_TOOL_NAMES.map((name) => VABES_MCP_TOOL_PREFIX + name).join(','),
    ];
    return modelOverride ? [...advice, '--model', modelOverride] : advice;
  }
  if (channel === 'codex') {
    const base = mode === 'work'
      ? ['exec', '--skip-git-repo-check', '--approve-for-me']
      : ['exec', '--ignore-user-config', '--skip-git-repo-check', '--sandbox', 'read-only'];
    return modelOverride ? [...base, '-m', modelOverride] : base;
  }
  if (channel === 'cursor') {
    const modelFlag = ['--output-format', 'text', '--model', modelOverride || 'composer-2.5'];
    return mode === 'work'
      ? ['--trust', '-p', ...modelFlag, '--auto-review']
      : ['--trust', '-p', ...modelFlag, '--mode', 'ask'];
  }
  return [];
}

export function architectModePromptLines(lang, mode) {
  const m = normalizeArchitectMode(mode);
  if (m === 'work') return [];
  if (lang === 'en') {
    return [
      'CHAT MODE: Advice only. Do not create, modify or delete files and do not run shell commands.',
      'If the owner asks for file changes, explain what you would do and that they can switch the chat to Work mode.',
    ];
  }
  return [
    'РЕЖИМ ЧАТА: только совет. Не создавай, не изменяй и не удаляй файлы и не запускай shell-команды.',
    'Если владелец просит изменить файлы, объясни, что сделал бы, и что можно переключить чат в режим «Работа».',
  ];
}

export function defaultArchitectMcpServerPath(owlDir) {
  return path.join(owlDir || path.join(process.env.LOCALAPPDATA || '', 'Vabes'), 'config', 'architect-mcp.json');
}

export function resolveRepoRoot() {
  return REPO_ROOT;
}

function tomlLiteralString(value) {
  const text = String(value);
  if (text.includes("'") || /[\r\n]/.test(text)) throw new Error('not a TOML literal string');
  return `'${text}'`;
}

/** Per-call codex exec -c mcp_servers… overrides (ARCH-EQUAL-1B/C). */
export function buildCodexMcpOverrides(mcpEnv, { name = 'vabes', nodePath = process.execPath, serverPath = MCP_BUILTIN_SERVER } = {}) {
  const scope = Object.fromEntries(Object.entries(mcpEnv || {}).filter(([, value]) => typeof value === 'string' && value !== ''));
  return [
    '-c', `mcp_servers.${name}.command=${tomlLiteralString(nodePath)}`,
    '-c', `mcp_servers.${name}.args=[${tomlLiteralString(serverPath)}]`,
    ...Object.entries(scope).flatMap(([key, value]) => ['-c', `mcp_servers.${name}.env.${key}=${tomlLiteralString(value)}`]),
  ];
}

/** True when spawn must not use shell:true while user prompt text is passed as argv. */
export function rejectsShellWithPromptArgv({ shell, argv = [] }) {
  if (!shell) return false;
  return argv.some((part) => {
    const s = String(part);
    return s.length > 0 && !s.startsWith('-');
  });
}