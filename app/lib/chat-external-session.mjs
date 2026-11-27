import fs from 'node:fs';
import path from 'node:path';
import { normalizeArchitectMode } from './architect-cli-mode.mjs';
import { isClaudeChatIdentity } from './claude-chat-session.mjs';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const FORBIDDEN = /--(?:permission-prompts|restricted|dangerously-|force|yolo)\b/i;

const PS_SINGLE_QUOTE = /['\u2018\u2019\u201a\u201b]/g;

function psSingleQuoted(value) {
  const text = String(value);
  if (/[\r\n]/.test(text)) {
    throw Object.assign(new Error('value-contains-newline'), { code: 'value-contains-newline' });
  }
  return `'${text.replace(PS_SINGLE_QUOTE, (ch) => ch + ch)}'`;
}

function assertAbsoluteExisting(filePath) {
  const resolved = path.resolve(String(filePath || ''));
  if (!path.isAbsolute(resolved)) {
    throw Object.assign(new Error('path-not-absolute'), { code: 'path-not-absolute' });
  }
  if (!fs.existsSync(resolved)) {
    throw Object.assign(new Error('path-missing'), { code: 'path-missing' });
  }
  return resolved;
}

/**
 * @param {{ exe: string, sessionId: string, folder: string, mode?: string, mcpConfigPath: string, allowedProjects?: string|string[] }} input
 */
export function buildExternalOpen(input = {}) {
  const sessionId = String(input.sessionId || '');
  if (!UUID.test(sessionId)) {
    throw Object.assign(new Error('bad-session-id'), { code: 'bad-session-id' });
  }
  const exe = assertAbsoluteExisting(input.exe);
  const folder = assertAbsoluteExisting(input.folder);
  const mcpConfigPath = assertAbsoluteExisting(input.mcpConfigPath);
  const mode = normalizeArchitectMode(input.mode);
  const allowed = Array.isArray(input.allowedProjects)
    ? input.allowedProjects.filter((key) => /^[a-z0-9_-]{1,64}$/i.test(key)).join(',')
    : String(input.allowedProjects || 'vabes').split(',').map((s) => s.trim()).filter(Boolean).join(',') || 'vabes';
  const args = [
    '--resume', sessionId,
    '--strict-mcp-config',
    '--mcp-config', mcpConfigPath,
    ...(mode === 'advice' ? ['--permission-mode', 'plan'] : []),
  ];
  const argText = args.map((part) => psSingleQuoted(part)).join(' ');
  const command = [
    `$env:VABES_MCP_ALLOWED_PROJECTS=${psSingleQuoted(allowed)}`,
    `$env:VABES_MCP_KNOWLEDGE_ROOT=${psSingleQuoted(folder)}`,
    `& ${psSingleQuoted(exe)} ${argText}`,
  ].join('; ');
  if (FORBIDDEN.test(command)) {
    throw Object.assign(new Error('forbidden-flag'), { code: 'forbidden-flag' });
  }
  return { command };
}

export function chatIdentityKey(identity) {
  if (!isClaudeChatIdentity(identity)) return '';
  return `${identity.project}|${identity.thread}|${identity.chatId}`.toLowerCase();
}

export function createChatExternalOpenRegistry() {
  /** @type {Map<string, { terminalId: string, identity: object }>} */
  const byKey = new Map();
  /** @type {Map<string, string>} */
  const keyByTerminal = new Map();

  function releaseTerminal(terminalId) {
    const key = keyByTerminal.get(terminalId);
    if (!key) return;
    keyByTerminal.delete(terminalId);
    const row = byKey.get(key);
    if (row?.terminalId === terminalId) byKey.delete(key);
  }

  return {
    register(identity, terminalId) {
      const key = chatIdentityKey(identity);
      if (!key || !terminalId) return false;
      releaseTerminal(terminalId);
      byKey.set(key, { terminalId: String(terminalId), identity: { ...identity } });
      keyByTerminal.set(String(terminalId), key);
      return true;
    },
    releaseTerminal,
    releaseByKey(identity) {
      const key = chatIdentityKey(identity);
      const row = byKey.get(key);
      if (!row) return null;
      keyByTerminal.delete(row.terminalId);
      byKey.delete(key);
      return row.terminalId;
    },
    isOpen(identity) {
      return byKey.has(chatIdentityKey(identity));
    },
    terminalFor(identity) {
      return byKey.get(chatIdentityKey(identity))?.terminalId || null;
    },
  };
}