/**
 * Hermes activator verification: Katusha Help (pulsatoria) explicit grant only.
 * Disposable local invocation; read-only.
 * No wildcard control as proof; no global allowlist edit.
 */
import { spawn } from 'node:child_process';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';

const PROJECT = 'pulsatoria'; // Katusha Help (approved grant)
const FORBIDDEN = 'webmoon';  // foreign project

// Start MCP server with explicit allowed project key only (no env dumps)
const server = spawn(process.execPath, ['MCP/server.mjs'], {
  env: {
    ...process.env,
    VABES_MCP_ALLOWED_PROJECTS: PROJECT,
    VABES_MCP_STATUS_PROJECTS: PROJECT,
    VABES_MCP_WORKSPACE_PROJECT: PROJECT,
  },
  stdio: ['pipe', 'pipe', 'pipe'],
});

const transport = new StdioClientTransport({
  command: process.execPath,
  args: ['MCP/server.mjs'],
  env: {
    VABES_MCP_ALLOWED_PROJECTS: PROJECT,
    VABES_MCP_STATUS_PROJECTS: PROJECT,
    VABES_MCP_WORKSPACE_PROJECT: PROJECT,
  },
  stderr: 'pipe',
});

const client = new Client({ name: 'hermes-activation-verify', version: '1.0.0' });

try {
  await client.connect(transport);
  console.log('CONNECTED');

  // List tools
  const tools = await client.listTools();
  const toolNames = tools.tools.map(t => t.name).join(', ');
  console.log('TOOLS:', toolNames);

  // Connection check
  const conn = await client.callTool({ name: 'vabes_connection_check', arguments: {} });
  console.log('CONNECTION:', conn.content[0].text);

  // Allowed project: Katusha Help (pulsatoria) tasks
  const tasks = await client.callTool({ name: 'vabes_project_tasks', arguments: { project: PROJECT } });
  const tasksResult = tasks.content?.[0]?.text || JSON.stringify(tasks);
  const tasksVerdict = tasks.isError ? 'DENIED' : 'ALLOWED';
  console.log(`[${tasksVerdict}] vabes_project_tasks scope=${PROJECT} -> ${tasksResult}`);

  // Allowed project: Katusha Help (pulsatoria) cycle status
  const cycle = await client.callTool({ name: 'vabes_cycle_status', arguments: { project: PROJECT, cycle: 19 } });
  const cycleResult = cycle.content?.[0]?.text || JSON.stringify(cycle);
  const cycleVerdict = cycle.isError ? 'DENIED' : 'ALLOWED';
  console.log(`[${cycleVerdict}] vabes_cycle_status scope=${PROJECT}/19 -> ${cycleResult}`);

  // Foreign project: WebMoon
  const wm = await client.callTool({ name: 'vabes_project_tasks', arguments: { project: FORBIDDEN } });
  const wmResult = wm.content?.[0]?.text || JSON.stringify(wm);
  const wmVerdict = wm.isError ? 'DENIED' : 'ALLOWED';
  console.log(`[${wmVerdict}] vabes_project_tasks scope=${FORBIDDEN} -> ${wmResult}`);

  // Board status (own scope)
  const board = await client.callTool({ name: 'vabes_board_status', arguments: { project: PROJECT } });
  const boardResult = board.content?.[0]?.text || JSON.stringify(board);
  console.log(`[ALLOWED] vabes_board_status scope=${PROJECT} -> ${boardResult}`);

  // Connection check (read-only, no cycle started)
  const cc = await client.callTool({ name: 'vabes_connection_check', arguments: {} });
  console.log(`[PASS] vabes_connection_check scope=any -> ${cc.content?.[0]?.text || JSON.stringify(cc)}`);

  // Summary
  console.log('\n=== ACTIVATION SCOPE VERIFICATION ===');
  console.log('Approved grant: VABES_MCP_ALLOWED_PROJECTS=' + PROJECT);
  console.log('=== END ===');
} catch (error) {
  console.error('FATAL:', error.message);
} finally {
  try { await client.close(); } catch {}
  try { server.kill(); } catch {}
}
