import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const SERVER = path.join(REPO_ROOT, 'app', 'lib', 'vabes-mcp-builtin-server.mjs');

/**
 * Write architect-only MCP config (Vabes stdio server only).
 * @param {string} owlDir
 * @param {{ nodePath?: string, fsImpl?: typeof fs }} [opts]
 */
export function ensureArchitectMcpConfig(owlDir, opts = {}) {
  const fsImpl = opts.fsImpl || fs;
  const configDir = path.join(owlDir, 'config');
  const target = path.join(configDir, 'architect-mcp.json');
  const nodePath = opts.nodePath || process.execPath;
  const payload = {
    mcpServers: {
      vabes: {
        command: nodePath,
        args: [SERVER],
      },
    },
  };
  fsImpl.mkdirSync(configDir, { recursive: true, mode: 0o700 });
  fsImpl.writeFileSync(target, JSON.stringify(payload, null, 2) + '\n', { encoding: 'utf8', mode: 0o600 });
  return target;
}