// Stands in for `agent -p` in tests. Reads MCP configuration like Cursor: user file under
// %USERPROFILE%\.cursor\mcp.json and workspace file under <workspace>\.cursor\mcp.json;
// workspace entries override names from the user file (same merge as the installed bundle suggests).
import fs from 'node:fs';
import path from 'node:path';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport, getDefaultEnvironment } from '@modelcontextprotocol/sdk/client/stdio.js';

const MARKER = 'MCP-FIXTURE-CALLS ';
const argv = process.argv.slice(2);
const valueOf = (name) => { const at = argv.indexOf(name); return at >= 0 ? argv[at + 1] : undefined; };

function readMcpServers(configPath) {
  try {
    const payload = JSON.parse(fs.readFileSync(configPath, 'utf8'));
    return payload?.mcpServers && typeof payload.mcpServers === 'object' ? payload.mcpServers : {};
  } catch { return {}; }
}

const workspace = valueOf('--workspace') || process.cwd();
const home = process.env.USERPROFILE || process.env.HOME || 'C:\\Users\\nobody';
const userServers = readMcpServers(path.join(home, '.cursor', 'mcp.json'));
const workspaceServers = readMcpServers(path.join(workspace, '.cursor', 'mcp.json'));
const servers = { ...userServers, ...workspaceServers };
const mode = valueOf('--mode') || null;

let prompt = '';
if (!process.stdin.isTTY) { try { prompt = fs.readFileSync(0, 'utf8'); } catch { /* no stdin */ } }
const scriptLine = prompt.split(/\r?\n/).reverse().find((line) => line.startsWith(MARKER));
const script = scriptLine ? JSON.parse(scriptLine.slice(MARKER.length)) : [];

const out = {
  fixture: 'fake-cursor',
  mode,
  workspace,
  isolatedHome: home,
  userServers: Object.keys(userServers).sort(),
  servers: {},
  calls: [],
};
const clients = {};
const connectNames = script.length
  ? new Set(script.map((step) => step.server || 'vabes'))
  : new Set(Object.keys(workspaceServers));
for (const [name, spec] of Object.entries(servers)) {
  if (!connectNames.has(name)) {
    out.servers[name] = { configured: true, source: userServers[name] ? 'user' : 'workspace' };
    continue;
  }
  if (!spec?.command) { out.servers[name] = { error: 'no-command' }; continue; }
  const client = new Client({ name: 'fake-cursor', version: '0.0.0' });
  await client.connect(new StdioClientTransport({
    command: spec.command,
    args: Array.isArray(spec.args) ? spec.args : [],
    env: { ...getDefaultEnvironment(), ...(spec.env || {}) },
    cwd: process.cwd(),
    stderr: 'ignore',
  }));
  clients[name] = client;
  out.servers[name] = {
    info: client.getServerVersion(),
    env: Object.keys(spec.env || {}).sort(),
    tools: (await client.listTools()).tools.map((tool) => tool.name),
  };
}

for (const step of script) {
  const server = step.server || 'vabes';
  const row = { server, tool: step.tool, arguments: step.arguments || {} };
  if (!clients[server]) row.error = 'server-not-configured';
  else {
    const result = await clients[server].callTool({ name: step.tool, arguments: row.arguments });
    row.isError = result.isError === true;
    row.text = (result.content || []).map((part) => part.text || '').join('');
  }
  out.calls.push(row);
}
for (const client of Object.values(clients)) await client.close();

process.stdout.write(JSON.stringify(out));