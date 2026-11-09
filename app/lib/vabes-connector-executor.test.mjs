import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { setPlanningArchitectCliSpawnForTests } from './planning-architect-cli.mjs';
import { runMcpPrimaryWithFailover } from './vabes-connector-executor.mjs';
import { VABES_CONNECTOR_ROUTE } from './vabes-connector-route.mjs';

after(() => setPlanningArchitectCliSpawnForTests(null));

test('MCP ready → route MCP with CLI reply body (mcp-connector mode)', async () => {
  setPlanningArchitectCliSpawnForTests((cmd, args) => {
    if (args?.includes('-p')) return { status: 0, stdout: 'mcp-path-ok', stderr: '' };
    return { status: 0, stdout: 'C:\\bin\\agent.exe', stderr: '' };
  });
  const host = {
    list: () => ({ enabled: true, servers: [{ id: 'x', state: 'running', toolCount: 3 }] }),
    refresh: async () => ({ enabled: true, servers: [{ id: 'x', state: 'running', toolCount: 3 }] }),
  };
  const out = await runMcpPrimaryWithFailover(
    {
      channel: 'cursor',
      text: 'ping',
      lang: 'ru',
      licenseActive: true,
      mcp: { enabled: true, primaryConnector: true },
      reasoning: { mode: 'mcp-connector', enabled: { cursor: true } },
    },
    { mcpHost: host },
  );
  assert.equal(out.ok, true);
  assert.equal(out.route, VABES_CONNECTOR_ROUTE.MCP);
  assert.match(out.reply, /mcp-path-ok/);
});

test('MCP off → plain CLI route', async () => {
  setPlanningArchitectCliSpawnForTests((cmd, args) => {
    if (args?.includes('-p')) return { status: 0, stdout: 'cli-only', stderr: '' };
    return { status: 0, stdout: 'C:\\bin\\agent.exe', stderr: '' };
  });
  const out = await runMcpPrimaryWithFailover(
    {
      channel: 'cursor',
      text: 'ping',
      licenseActive: true,
      mcp: { enabled: true, primaryConnector: false },
      reasoning: { enabled: { cursor: true } },
    },
    { mcpHost: null },
  );
  assert.equal(out.ok, true);
  assert.equal(out.route, 'subscription-cli');
});
