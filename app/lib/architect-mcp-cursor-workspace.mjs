import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const SERVER = path.join(REPO_ROOT, 'app', 'lib', 'vabes-mcp-builtin-server.mjs');

function writeCursorMcpConfig(targetDir, { nodePath, mcpEnv, fsImpl }) {
  const env = Object.fromEntries(
    Object.entries(mcpEnv || {}).filter(([, value]) => typeof value === 'string' && value !== ''),
  );
  const body = JSON.stringify({
    mcpServers: {
      vabes: {
        command: nodePath,
        args: [SERVER],
        ...(Object.keys(env).length ? { env } : {}),
      },
    },
  }, null, 2) + '\n';
  const cursorDir = path.join(targetDir, '.cursor');
  fsImpl.mkdirSync(cursorDir, { recursive: true });
  fsImpl.writeFileSync(path.join(cursorDir, 'mcp.json'), body, 'utf8');
}

/**
 * Isolated Cursor profile: empty home (no user MCP) + workspace holding only the per-call Vabes server.
 * @param {{ mcpEnv: Record<string, string>, repoRoot?: string, nodePath?: string, fsImpl?: typeof fs }} input
 */
export function prepareArchitectCursorMcp(input = {}) {
  const fsImpl = input.fsImpl || fs;
  const mcpEnv = input.mcpEnv;
  if (!mcpEnv || typeof mcpEnv !== 'object') throw new Error('mcpEnv required');
  const nodePath = input.nodePath || process.execPath;
  const isolatedHome = fsImpl.mkdtempSync(path.join(os.tmpdir(), 'vabes-cursor-home-'));
  const workspaceRoot = fsImpl.mkdtempSync(path.join(os.tmpdir(), 'vabes-cursor-ws-'));
  writeCursorMcpConfig(workspaceRoot, { nodePath, mcpEnv, fsImpl });
  return {
    isolatedHome,
    workspaceRoot,
    addDir: input.repoRoot || REPO_ROOT,
    cleanup() {
      fsImpl.rmSync(isolatedHome, { recursive: true, force: true });
      fsImpl.rmSync(workspaceRoot, { recursive: true, force: true });
    },
  };
}

/** @param {{ workspaceRoot: string, addDir: string }} prepared */
export function buildCursorMcpArgv(prepared) {
  return ['--workspace', prepared.workspaceRoot, '--add-dir', prepared.addDir];
}