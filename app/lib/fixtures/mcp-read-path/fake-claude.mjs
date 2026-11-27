// Tool fixture that stands in for the Claude Code CLI in tests. It is an MCP client, not a model:
// it starts the servers of --mcp-config the way the adapter asked for, runs the tool calls listed
// on the last "MCP-FIXTURE-CALLS" line of the prompt, and prints what actually happened as JSON.
// It never calls a provider and never reads user-level Claude or MCP settings.
import fs from 'node:fs';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport, getDefaultEnvironment } from '@modelcontextprotocol/sdk/client/stdio.js';

const MARKER = 'MCP-FIXTURE-CALLS ';
const argv = process.argv.slice(2);
const valueOf = (name) => { const at = argv.indexOf(name); return at >= 0 ? argv[at + 1] : undefined; };

const prompt = fs.readFileSync(0, 'utf8');
const scriptLine = prompt.split(/\r?\n/).reverse().find((line) => line.startsWith(MARKER));
const script = scriptLine ? JSON.parse(scriptLine.slice(MARKER.length)) : [];

const strict = argv.includes('--strict-mcp-config');
const configPath = valueOf('--mcp-config');
const allowRules = String(valueOf('--allowedTools') || '').split(',').map((rule) => rule.trim()).filter(Boolean);
const servers = strict && configPath ? JSON.parse(fs.readFileSync(configPath, 'utf8')).mcpServers || {} : {};

// Claude Code names an MCP tool `mcp__<server>__<tool>`; a bare `mcp__<server>` rule allows the server.
const permitted = (server, tool) => allowRules.includes(`mcp__${server}__${tool}`) || allowRules.includes(`mcp__${server}`);

// Whether a real client hands its whole environment to a stdio server is not documented.
// "inherit" models a client that does; "declared-only" one that passes only the config's env block.
const envMode = process.env.FAKE_CLAUDE_SERVER_ENV === 'declared-only' ? 'declared-only' : 'inherit';
const serverEnv = (declared) => ({
  ...(envMode === 'inherit' ? process.env : getDefaultEnvironment()),
  ...(declared || {}),
});

const out = { fixture: 'fake-claude', strict, mcpConfig: configPath || null, envMode, servers: {}, calls: [] };
const clients = {};
for (const [name, spec] of Object.entries(servers)) {
  const client = new Client({ name: 'fake-claude', version: '0.0.0' });
  await client.connect(new StdioClientTransport({
    command: spec.command, args: spec.args || [], env: serverEnv(spec.env), cwd: process.cwd(), stderr: 'ignore',
  }));
  clients[name] = client;
  out.servers[name] = {
    info: client.getServerVersion(),
    tools: (await client.listTools()).tools.map((tool) => tool.name),
  };
}

for (const step of script) {
  const server = step.server || 'vabes';
  const row = { server, tool: step.tool, arguments: step.arguments || {}, permitted: permitted(server, step.tool) };
  if (!clients[server]) row.error = 'server-not-configured';
  else if (row.permitted) {
    const result = await clients[server].callTool({ name: step.tool, arguments: row.arguments });
    row.isError = result.isError === true;
    row.text = (result.content || []).map((part) => part.text || '').join('');
  }
  out.calls.push(row);
}
for (const client of Object.values(clients)) await client.close();

const transcript = JSON.stringify(out);
process.stdout.write(argv.includes('--output-format') && valueOf('--output-format') === 'json'
  ? JSON.stringify({ type: 'result', result: transcript, session_id: '11111111-1111-4111-8111-111111111111' })
  : transcript);
