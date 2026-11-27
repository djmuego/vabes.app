/** Explicit allowlist of synchronous child-process calls reachable from the monitor main thread (AUD-03). */
export const MAIN_THREAD_SPAWN_ALLOWLIST = new Map([
  ['app/monitor.mjs', 'lane control, PowerShell launchers, owner actions (AUD-15)'],
  ['app/lib/chats-terminal.mjs', 'taskkill for owned PTY sessions on Windows'],
  ['app/lib/mcp-host.mjs', 'killProcessTree taskkill on Windows for MCP session cleanup'],
  ['app/lib/mcp-github-preset.mjs', 'sync mcpCommandOnPath kept for unit tests and sync callers'],
  ['app/lib/planning-architect-cli.mjs', 'sync resolve/run paths for worker fallback and injected tests'],
  ['app/lib/terminal-cycle-launch.windows-acceptance.mjs', 'owner-present Windows acceptance script, not monitor-imported (CURSOR-TERMINAL-START)'],
  ['app/voice-cpu-pilot/message-background-browser.mjs', 'owner-present Edge Win32 fixture for message-background proof (GROK-PIPER-DEFAULT-1120; not monitor-imported)'],
]);

export function findDisallowedMainThreadSpawns(fileText, filePath) {
  if (MAIN_THREAD_SPAWN_ALLOWLIST.has(filePath)) return [];
  const hits = [];
  if (/\bspawnSync\s*\(/.test(fileText)) hits.push('spawnSync');
  if (/\bexecSync\s*\(/.test(fileText)) hits.push('execSync');
  if (/\bexecFileSync\s*\(/.test(fileText)) hits.push('execFileSync');
  return hits;
}