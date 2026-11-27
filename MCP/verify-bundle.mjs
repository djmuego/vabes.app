/** Verify that the staged MCP Bundle works without importing project node_modules. */
import path from 'node:path';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';

const stage = process.argv[2]
  ? path.resolve(process.argv[2])
  : path.join(import.meta.dirname, 'dist', 'vabes-mcp-stage');
const client = new Client({ name: 'vabes-bundle-check', version: '1.0.0' }, { capabilities: {} });
const transport = new StdioClientTransport({
  command: process.execPath,
  args: [path.join(stage, 'server', 'index.mjs')],
  env: { ...process.env, VABES_MCP_KNOWLEDGE_ROOT: path.resolve(import.meta.dirname, '..'), VABES_MCP_ALLOWED_PROJECTS: 'vabes' },
});
try {
  await client.connect(transport);
  const listed = await client.listTools();
  if (listed.tools.length !== 12) throw new Error(`Expected twelve tools, got ${listed.tools.length}`);
  const checked = await client.callTool({ name: 'vabes_connection_check', arguments: {} });
  if (checked.isError || JSON.parse(checked.content[0]?.text || '{}').connected !== true) throw new Error('Connection check failed');
  const searched = await client.callTool({ name: 'vabes_search_knowledge', arguments: { query: 'MCP' } });
  if (searched.isError || JSON.parse(searched.content[0]?.text || '{}').searchedFiles < 1) throw new Error('Knowledge root was not available');
  const workspace = await client.callTool({ name: 'vabes_workspace_read_text', arguments: { project: 'vabes', path: 'README.md' } });
  if (workspace.isError || !JSON.parse(workspace.content[0]?.text || '{}').text) throw new Error('Workspace read was not available');
  process.stdout.write('Staged Vabes MCP: connected, twelve tools, read-only workspace access.\n');
} catch (error) {
  process.stderr.write(`Bundle verification failed: ${error?.message || error}\n`);
  process.exitCode = 1;
} finally {
  await client.close();
}
