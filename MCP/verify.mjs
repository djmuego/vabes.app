/** Read-only installation check for the local Vabes MCP package. */
import path from 'node:path';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';

const server = path.join(import.meta.dirname, 'server.mjs');
const client = new Client({ name: 'vabes-package-check', version: '1.0.0' }, { capabilities: {} });
const transport = new StdioClientTransport({ command: process.execPath, args: [server] });

try {
  await client.connect(transport);
  const { tools } = await client.listTools();
  const check = await client.callTool({ name: 'vabes_connection_check', arguments: {} });
  const connected = !check.isError && JSON.parse(check.content[0]?.text || '{}').connected === true;
  if (!connected) throw new Error('MCP connection check did not pass');
  process.stdout.write(`MCP stdio: connected; tools: ${tools.length}; write tools: ${tools.filter((tool) => tool.annotations?.readOnlyHint === false).length}\n`);
  process.stdout.write('Board and client-specific registration require separate checks.\n');
} catch (error) {
  process.stderr.write(`MCP verification failed: ${error?.message || error}\n`);
  process.exitCode = 1;
} finally {
  await client.close();
}
