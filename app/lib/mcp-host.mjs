/** MCP host: spawn + listTools discovery (ported from Luna I1; connect injectable for tests). */
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';
import {
  buildMcpChildEnv,
  loadMcpConfig,
  saveMcpConfig,
  MCP_SERVER_CAP,
  MCP_TOOL_CAP,
} from './mcp-config.mjs';
import { isGithubMcpCommand, mcpCommandOnPath } from './mcp-github-preset.mjs';
import { isCursorMcpCommand, cursorMcpOnPath } from './mcp-cursor-preset.mjs';
import { isCodexMcpCommand, codexMcpOnPath } from './mcp-codex-preset.mjs';
import { enrichMcpConnectorEnv } from './mcp-connector-env.mjs';
import { subscriptionCliChannelFromArgs } from './mcp-subscription-cli-preset.mjs';

export const MCP_DISCOVER_TIMEOUT_MS = 10_000;
/** Args marker for in-repo builtin MCP entry (fs-ro port optional later). */
export const VABES_MCP_BUILTIN_MARKER = 'vabes-mcp-builtin-entry';
export const VABES_BUILTIN_MCP_IDS = new Set(['vibes-app', 'vabes']);
const BUILTIN_SERVER_FILE = fileURLToPath(new URL('./vabes-mcp-builtin-server.mjs', import.meta.url));

export function isBuiltinMcpServerId(id) {
  return VABES_BUILTIN_MCP_IDS.has(String(id || ''));
}

/**
 * @typedef {{ name: string, description?: string }} McpDiscoveredTool
 * @typedef {{ pid?: number, listTools(): Promise<McpDiscoveredTool[]>, checkConnection?: () => Promise<void>, kill(): void }} McpSession
 * @typedef {(opts: { command: string, args: string[], env: Record<string, string> }) => Promise<McpSession>} McpConnectFn
 * @typedef {(action: string, detail: string) => Promise<'allow'|'deny'|'timeout'>} McpAskOwner
 * @typedef {'off'|'missing'|'error'|'running'} McpServerState
 */

/** @param {Pick<import('./mcp-config.mjs').McpServerConfig, 'command'|'args'|'locality'>} config */
export function effectiveMcpLocality(config) {
  if (config.locality === 'builtin') return 'builtin';
  const args = Array.isArray(config.args) ? config.args : [];
  const cmd = String(config.command || '');
  const cmdBase = cmd.replace(/\\/g, '/').split('/').pop()?.replace(/\.exe$/i, '') ?? cmd;
  if (
    args.includes(VABES_MCP_BUILTIN_MARKER) &&
    (cmd === process.execPath || cmdBase === 'node' || cmdBase === process.execPath)
  ) {
    return 'builtin';
  }
  return 'external';
}

export function formatMcpAddOwnerPrompt(input) {
  const { id, label, command, args, secretNames } = input;
  const argsSuffix = args.length ? ` ${args.join(' ')}` : '';
  const lines = [
    `Добавить MCP-сервер «${label}» (${id})`,
    `Команда: ${command}${argsSuffix}`,
  ];
  if (secretNames.length) lines.push(`Секреты (только имена): ${secretNames.join(', ')}`);
  return lines.join('\n');
}

/** Owner gate prompt for MCP vibes.app binding (was «mcp.test»). */
export function formatMcpVibesAppOwnerPrompt(input) {
  const { id, label, command, args, secretNames } = input;
  const argsSuffix = args.length ? ` ${args.join(' ')}` : '';
  const lines = [
    `MCP vibes.app: подключить сервер «${label}» (${id})`,
    `Команда: ${command}${argsSuffix}`,
  ];
  if (secretNames.length) lines.push(`Секреты (только имена): ${secretNames.join(', ')}`);
  return lines.join('\n');
}

/** @deprecated use formatMcpVibesAppOwnerPrompt */
export const formatMcpTestOwnerPrompt = formatMcpVibesAppOwnerPrompt;

/** @template T @param {Promise<T>} op @param {number} timeoutMs @param {string} [label] */
export function withTimeout(op, timeoutMs, label = 'mcp_timeout') {
  let timer;
  return new Promise((resolve, reject) => {
    timer = setTimeout(() => reject(new Error(label)), timeoutMs);
    op.then(
      (value) => {
        if (timer) clearTimeout(timer);
        resolve(value);
      },
      (error) => {
        if (timer) clearTimeout(timer);
        reject(error);
      },
    );
  });
}

function killProcessTree(pid) {
  if (pid === undefined || pid <= 0) return;
  if (process.platform === 'win32') {
    spawnSync('taskkill', ['/T', '/F', '/PID', String(pid)], { stdio: 'ignore', windowsHide: true });
    return;
  }
  try {
    process.kill(-pid, 'SIGKILL');
  } catch {
    try {
      process.kill(pid, 'SIGKILL');
    } catch {
      /* gone */
    }
  }
}

/** Stdio session via @modelcontextprotocol/sdk 1.30.0 (Luna I1 parity; Luna resolves via @luna/browser). */
export async function connectStdioMcpSession(opts) {
  const timeoutMs = opts.timeoutMs ?? MCP_DISCOVER_TIMEOUT_MS;
  const transport = new StdioClientTransport({
    command: opts.command,
    args: opts.args,
    env: opts.env,
    stderr: 'pipe',
  });
  transport.stderr?.on('data', () => undefined);
  const client = new Client({ name: 'vibes.app-mcp-host', version: '0.1.0' });
  let closed = false;
  client.onclose = () => { closed = true; };
  const close = async () => {
    if (closed) return;
    closed = true;
    try {
      await client.close();
    } catch {
      /* ignore */
    }
    try {
      await transport.close();
    } catch {
      /* ignore */
    }
    killProcessTree(transport.pid);
  };
  try {
    await withTimeout(client.connect(transport), timeoutMs);
  } catch (error) {
    await close();
    throw error;
  }
  return {
    pid: transport.pid,
    async listTools() {
      if (closed) throw new Error('mcp_session_closed');
      const listed = await withTimeout(client.listTools(), timeoutMs);
      return listed.tools
        .filter((t) => typeof t.name === 'string' && t.name.trim())
        .map((t) => ({
          name: t.name.trim(),
          ...(t.description ? { description: t.description } : {}),
        }));
    },
    async checkConnection() {
      if (closed) throw new Error('mcp_session_closed');
      const result = await withTimeout(client.callTool({ name: 'vabes_connection_check', arguments: {} }), timeoutMs);
      const body = result.content?.find((item) => item.type === 'text')?.text;
      let status;
      try { status = JSON.parse(body ?? ''); } catch { /* invalid check response */ }
      if (result.isError || status?.connected !== true || status?.transport !== 'stdio') {
        throw new Error('mcp_connection_check_failed');
      }
    },
    kill: () => {
      void close();
    },
  };
}

function defaultCommandExists(command) {
  if (isCursorMcpCommand(command)) return cursorMcpOnPath();
  if (isCodexMcpCommand(command)) return codexMcpOnPath();
  if (isGithubMcpCommand(command) || /[\\/]/.test(command) || /^[A-Za-z]:/.test(command)) {
    return mcpCommandOnPath(command);
  }
  return true;
}

/**
 * @param {{
 *   configDir: string,
 *   enabled: () => boolean,
 *   privacy: () => boolean,
 *   getSecret: (name: string) => string|undefined,
 *   putSecret?: (name: string, value: string) => void,
 *   askOwner?: McpAskOwner,
 *   connect?: McpConnectFn,
 *   log?: (message: string, fields?: Record<string, unknown>) => void,
 *   commandExists?: (command: string) => boolean,
 * }} options
 */
export function createMcpHost(options) {
  const connect = options.connect ?? ((o) => connectStdioMcpSession(o));
  const log = options.log ?? (() => undefined);
  const commandExists = options.commandExists ?? defaultCommandExists;
  const logSignals = new Map();
  const logOnStateChange = (key, message, fields) => {
    const sig = JSON.stringify({ message, fields: fields ?? null });
    if (logSignals.get(key) === sig) return;
    logSignals.set(key, sig);
    log(message, fields);
  };
  const resolveCommandExists = async (command) => {
    const value = commandExists(command);
    return typeof value?.then === 'function' ? value : Promise.resolve(value);
  };
  /** @type {Map<string, { config: import('./mcp-config.mjs').McpServerConfig, state: McpServerState, toolCount: number, session?: McpSession, revoked: boolean, discovering?: Promise<void> }>} */
  const rows = new Map();

  const reloadConfig = () => {
    const loaded = loadMcpConfig(options.configDir);
    if (!loaded.ok) {
      log('mcp config refused', { reason: loaded.reason });
      return [];
    }
    return loaded.servers;
  };

  const syncRows = () => {
    const servers = reloadConfig();
    const keep = new Set(servers.map((s) => s.id));
    for (const [id, row] of rows) {
      if (!keep.has(id)) {
        row.session?.kill();
        rows.delete(id);
      }
    }
    for (const config of servers) {
      const existing = rows.get(config.id);
      if (existing) {
        const sig = `${config.command}\0${JSON.stringify(config.args)}`;
        const prev = `${existing.config.command}\0${JSON.stringify(existing.config.args)}`;
        if (sig !== prev) {
          log('mcp config changed, recycling session', { id: config.id });
          reset(existing);
        }
        existing.config = config;
      } else rows.set(config.id, { config, state: 'off', toolCount: 0, revoked: false });
    }
  };

  const snapshot = () => {
    const enabled = options.enabled();
    syncRows();
    const servers = [...rows.values()].map((row) => ({
      id: row.config.id,
      label: row.config.label,
      locality: effectiveMcpLocality(row.config),
      subscriptionCli: subscriptionCliChannelFromArgs(row.config.args),
      state: !enabled || row.revoked ? 'off' : row.state,
      toolCount: !enabled || row.revoked ? 0 : row.toolCount,
    }));
    return { enabled, servers };
  };

  const reset = (row, state = 'off') => {
    row.session?.kill();
    row.session = undefined;
    row.state = state;
    row.toolCount = 0;
  };
  const stopExternal = () => {
    for (const row of rows.values()) {
      if (effectiveMcpLocality(row.config) === 'external') reset(row);
    }
  };
  const stopAll = () => {
    for (const row of rows.values()) reset(row);
  };
  const failState = (message) => (/ENOENT|mcp_missing/.test(message) ? 'missing' : 'error');
  const safeReason = (message, secretNames) => {
    let out = message;
    for (const name of secretNames ?? []) {
      const value = options.getSecret(name);
      if (value) out = out.split(value).join('***');
    }
    return out.slice(0, 80);
  };

  const blockedExternal = (row) =>
    row.revoked || !options.enabled() || (options.privacy() && effectiveMcpLocality(row.config) === 'external');

  const ensureDiscoverOnce = async (row) => {
    if (row.revoked || !options.enabled()) {
      row.state = 'off';
      row.toolCount = 0;
      return;
    }
    if (options.privacy() && effectiveMcpLocality(row.config) === 'external') {
      reset(row);
      return;
    }
    if (row.session && row.state === 'running') {
      try {
        const tools = await withTimeout(row.session.listTools(), MCP_DISCOVER_TIMEOUT_MS, 'mcp_health_timeout');
        if (effectiveMcpLocality(row.config) === 'builtin') await row.session.checkConnection?.();
        if (tools.length > MCP_TOOL_CAP) {
          reset(row, 'error');
          log('mcp tool cap exceeded', { id: row.config.id, cap: MCP_TOOL_CAP });
          return;
        }
        row.toolCount = tools.length;
        return;
      } catch (error) {
        const message = error instanceof Error ? error.message : 'mcp_health_failed';
        log('mcp session unhealthy, reconnecting', { id: row.config.id, reason: safeReason(message, row.config.secretNames) });
        reset(row, failState(message));
      }
    }
    if (row.session && row.state !== 'running') {
      row.session.kill();
      row.session = undefined;
    }
    const allowed = reloadConfig().find((s) => s.id === row.config.id);
    if (!allowed || allowed.command !== row.config.command) {
      reset(row, 'error');
      log('mcp spawn refused: command not in file', { id: row.config.id });
      return;
    }
    if (!(await resolveCommandExists(row.config.command))) {
      reset(row, 'missing');
      logOnStateChange(`missing:${row.config.id}`, 'mcp binary missing', { id: row.config.id });
      return;
    }
    const builtin = effectiveMcpLocality(row.config) === 'builtin';
    if (builtin && !(
      isBuiltinMcpServerId(row.config.id) &&
      row.config.args.length === 1 &&
      row.config.args[0] === VABES_MCP_BUILTIN_MARKER &&
      /^(node|node\.exe)$/i.test(row.config.command.replace(/\\/g, '/').split('/').pop() || '')
    )) {
      reset(row, 'error');
      log('mcp builtin entry refused', { id: row.config.id });
      return;
    }
    const subCh = subscriptionCliChannelFromArgs(row.config.args);
    if (subCh) {
      const probe = await Promise.resolve(options.probeSubscriptionCli?.(subCh));
      if (!probe?.ok) {
        reset(row, 'missing');
        logOnStateChange(`subcli:${row.config.id}:${subCh}`, 'mcp subscription cli missing', { id: row.config.id, channel: subCh });
        return;
      }
      row.state = 'running';
      row.toolCount = 1;
      return;
    }
    const childEnv = buildMcpChildEnv(row.config.secretNames, options.getSecret);
    if (builtin) childEnv.VABES_MCP_ALLOWED_PROJECTS = '*';
    const env = enrichMcpConnectorEnv(row.config.command, childEnv);
    try {
      const session = await connect({
        command: builtin ? process.execPath : row.config.command,
        args: builtin ? [BUILTIN_SERVER_FILE] : row.config.args,
        env,
      });
      if (blockedExternal(row)) {
        session.kill();
        reset(row);
        return;
      }
      row.session = session;
      try {
        const tools = await session.listTools();
        if (builtin) await session.checkConnection?.();
        if (blockedExternal(row)) {
          reset(row);
          return;
        }
        if (tools.length > MCP_TOOL_CAP) {
          reset(row, 'error');
          log('mcp tool cap exceeded', { id: row.config.id, cap: MCP_TOOL_CAP });
          return;
        }
        row.toolCount = tools.length;
        row.state = 'running';
      } catch (error) {
        const message = error instanceof Error ? error.message : 'mcp_error';
        reset(row, failState(message));
        log('mcp discover failed', { id: row.config.id, reason: safeReason(message, row.config.secretNames) });
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : 'mcp_spawn_failed';
      reset(row, failState(message));
      log('mcp spawn failed', { id: row.config.id, reason: safeReason(message, row.config.secretNames) });
    }
  };

  const ensureDiscover = (row) => {
    if (row.discovering) return row.discovering;
    const run = ensureDiscoverOnce(row).finally(() => {
      if (row.discovering === run) row.discovering = undefined;
    });
    row.discovering = run;
    return run;
  };

  return {
    list: () => snapshot(),
    async refresh() {
      if (!options.enabled()) {
        stopAll();
        return snapshot();
      }
      syncRows();
      for (const row of rows.values()) {
        if (!row.revoked) await ensureDiscover(row);
      }
      return snapshot();
    },
    async revoke(id) {
      syncRows();
      const row = rows.get(id);
      if (!row) return { error: 'not_found' };
      row.session?.kill();
      row.session = undefined;
      row.revoked = true;
      row.state = 'off';
      row.toolCount = 0;
      return snapshot();
    },
    async add(input) {
      const id = input.id?.trim();
      const label = input.label?.trim();
      const command = input.command?.trim();
      if (!id || !label || !command || (input.locality !== 'builtin' && input.locality !== 'external')) {
        return { error: 'invalid', reason: 'id, label, command, locality required' };
      }
      const args = Array.isArray(input.args) ? input.args.filter((a) => typeof a === 'string') : [];
      const secretNames = (input.secretNames ?? Object.keys(input.secrets ?? {})).map((n) => n.trim()).filter(Boolean);
      const ask = options.askOwner;
      if (!ask) return { error: 'refused', reason: 'no_permission_gate' };
      const decision = await ask('mcp.add', formatMcpAddOwnerPrompt({ id, label, command, args, secretNames }));
      if (decision !== 'allow') return { error: 'refused', reason: decision };
      const current = reloadConfig();
      if (current.some((s) => s.id === id)) return { error: 'duplicate', reason: id };
      if (current.length >= MCP_SERVER_CAP) return { error: 'cap', reason: `не больше ${MCP_SERVER_CAP} MCP-серверов` };
      for (const name of secretNames) {
        const value = input.secrets?.[name];
        if (typeof value === 'string' && value.length > 0) {
          if (!options.putSecret) return { error: 'refused', reason: 'no_keystore' };
          options.putSecret(name, value);
        }
      }
      const next = {
        id,
        label,
        command,
        args,
        locality: input.locality,
        ...(secretNames.length ? { secretNames } : {}),
      };
      const saved = saveMcpConfig(options.configDir, [...current, next]);
      if (!saved.ok) return { error: 'invalid', reason: saved.reason };
      rows.set(id, { config: next, state: 'off', toolCount: 0, revoked: false });
      return snapshot();
    },
    async remove(id) {
      const trimmed = id.trim();
      const current = reloadConfig();
      if (!current.some((s) => s.id === trimmed)) return { error: 'not_found' };
      const ask = options.askOwner;
      if (!ask) return { error: 'refused', reason: 'no_permission_gate' };
      const label = current.find((s) => s.id === trimmed)?.label ?? trimmed;
      const decision = await ask('mcp.remove', `Удалить MCP-сервер «${label}» (${trimmed})`);
      if (decision !== 'allow') return { error: 'refused', reason: decision };
      const latest = reloadConfig();
      if (!latest.some((s) => s.id === trimmed)) return { error: 'not_found' };
      const saved = saveMcpConfig(
        options.configDir,
        latest.filter((s) => s.id !== trimmed),
      );
      if (!saved.ok) return { error: 'invalid', reason: saved.reason };
      const row = rows.get(trimmed);
      row?.session?.kill();
      rows.delete(trimmed);
      return snapshot();
    },
    async test(id) {
      syncRows();
      const trimmed = id.trim();
      const row = rows.get(trimmed);
      if (!row) return { error: 'not_found' };
      const ask = options.askOwner;
      if (!ask) return { error: 'refused', reason: 'no_permission_gate' };
      const { id: sid, label, command, args, secretNames } = row.config;
      const decision = await ask(
        'mcp.vibes.app',
        formatMcpVibesAppOwnerPrompt({
          id: sid,
          label,
          command,
          args,
          secretNames: secretNames ?? [],
        }),
      );
      if (decision !== 'allow') return { error: 'refused', reason: decision };
      row.revoked = false;
      await ensureDiscover(row);
      return snapshot();
    },
    onPrivacyOn: stopExternal,
    stopAll,
    liveSessionCount() {
      let n = 0;
      for (const row of rows.values()) if (row.session) n += 1;
      return n;
    },
  };
}
