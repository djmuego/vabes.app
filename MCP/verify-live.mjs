/** Live board smoke test; no cycle control. Optional bounded note write. */
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';

const project = 'vabes';
const writeNote = process.argv.includes('--write-note');
const server = path.join(import.meta.dirname, 'server.mjs');
const client = new Client({ name: 'vabes-live-check', version: '1.0.0' }, { capabilities: {} });
const transport = new StdioClientTransport({ command: process.execPath, args: [server] });

async function call(name, args) {
  const result = await client.callTool({ name, arguments: args });
  if (result.isError) throw new Error(`${name}: ${result.content?.[0]?.text || 'failed'}`);
  return JSON.parse(result.content?.[0]?.text || '{}');
}

try {
  await client.connect(transport);
  const board = await call('vabes_board_status', { project });
  if (!board.project) throw new Error('Vabes project missing from scoped board');
  const tasks = await call('vabes_project_tasks', { project });
  const cycle = board.project.lanes?.[0]?.number;
  const lane = cycle ? await call('vabes_cycle_status', { project, cycle }) : null;
  process.stdout.write(`Board: connected; project: ${board.project.name}; documented tasks: ${tasks.total}; cycle checked: ${lane?.number || 0}\n`);
  if (writeNote) {
    const requestId = `mcp-smoke-${randomUUID()}`;
    const args = { project, text: 'MCP live write smoke test: no cycle action requested.', requestId };
    const first = await call('vabes_project_note', args);
    const repeat = await call('vabes_project_note', args);
    if (!first.saved || first.duplicate || !repeat.duplicate) throw new Error('Note deduplication failed');
    process.stdout.write('Note: saved once; repeated request deduplicated; cycles unchanged.\n');
  }
} catch (error) {
  process.stderr.write(`MCP live check failed: ${error?.message || error}\n`);
  process.exitCode = 1;
} finally {
  await client.close();
}
