import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const SERVER = path.join(REPO_ROOT, 'app', 'lib', 'vabes-mcp-builtin-server.mjs');

/**
 * Write architect-only MCP config (Vabes stdio server only).
 *
 * With `env`, the scope of the call is written into the server entry itself, so it reaches the
 * server through the documented `env` block whether or not the CLI hands its own environment to
 * a stdio server. Such a config is named by its content: two chats with different scopes never
 * share a file, and the same scope reuses one.
 *
 * @param {string} owlDir
 * @param {{ nodePath?: string, fsImpl?: typeof fs, env?: Record<string, string> | null }} [opts]
 */
export function ensureArchitectMcpConfig(owlDir, opts = {}) {
  const fsImpl = opts.fsImpl || fs;
  const configDir = path.join(owlDir, 'config');
  const nodePath = opts.nodePath || process.execPath;
  const env = opts.env && typeof opts.env === 'object'
    ? Object.fromEntries(Object.entries(opts.env).filter(([, value]) => typeof value === 'string' && value !== '').sort(([a], [b]) => a.localeCompare(b)))
    : null;
  const payload = {
    mcpServers: {
      vabes: {
        command: nodePath,
        args: [SERVER],
        ...(env ? { env } : {}),
      },
    },
  };
  const body = JSON.stringify(payload, null, 2) + '\n';
  const name = env
    ? `architect-mcp-${crypto.createHash('sha256').update(body).digest('hex').slice(0, 16)}.json`
    : 'architect-mcp.json';
  const target = path.join(configDir, name);
  fsImpl.mkdirSync(configDir, { recursive: true, mode: 0o700 });
  fsImpl.writeFileSync(target, body, { encoding: 'utf8', mode: 0o600 });
  return target;
}
