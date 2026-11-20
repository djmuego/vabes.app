import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';

const SERVER = 'D:/project/vabes.app/MCP/server.mjs';
const env = {
  VABES_MCP_ALLOWED_PROJECTS: '*',
  VABES_MCP_STATUS_PROJECTS: 'pulsatoria',
  VABES_MCP_WORKSPACE_PROJECT: 'pulsatoria',
  VABES_MCP_KNOWLEDGE_ROOT: 'D:/project/vabes.app/app/lib/claims',
};

const client = new Client({ name: 'vabes-readonly-verify-20261121', version: '1.0.0' });
const transport = new StdioClientTransport({
  command: 'node',
  args: [SERVER],
  env,
  cwd: 'D:/project/vabes.app',
});
await client.connect(transport);

const tools = await client.listTools();
console.log('CONNECTED');
console.log('TOOLS:', tools.tools.map(t => t.name).join(', '));

// 1. Connection check
const cc = await client.callTool({ name: 'vabes_connection_check', arguments: {} });
console.log('CONNECTION:', JSON.stringify(cc.result));

// 2. Katusha Help tasks (pulsatoria)
const tasks = await client.callTool({ name: 'vabes_project_tasks', arguments: { project: 'pulsatoria' } });
console.log('KATUSHA-TASKS:', tasks.result ? JSON.stringify(tasks.result).substring(0, 200) : 'DENIED');

// 3. Katusha cycle status
const cycle = await client.callTool({ name: 'vabes_cycle_status', arguments: { project: 'pulsatoria', cycle: 19 } });
console.log('CYCLE-STATUS:', cycle.result ? JSON.stringify(cycle.result).substring(0, 200) : 'DENIED');

// 4. WebMoon refusal
const wm = await client.callTool({ name: 'vabes_project_tasks', arguments: { project: 'webmoon' } });
console.log('WEBMOON-DENIED:', wm.result ? JSON.stringify(wm.result).substring(0, 200) : 'DENIED');

// 5. Board status
const board = await client.callTool({ name: 'vabes_board_status', arguments: { project: 'pulsatoria' } });
console.log('BOARD:', board.result ? JSON.stringify(board.result).substring(0, 300) : 'DENIED');

await client.close();
