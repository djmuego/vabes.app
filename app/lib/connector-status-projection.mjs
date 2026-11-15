// Presentation data only: a discovered MCP server is not proof of a successful tool read.
const EXPECTED_BUILTIN_TOOLS = 9;
const MCP_STATES = new Set(['off', 'running', 'missing', 'error']);

function timestamp(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d/.test(value)) return null;
  const parsed = Date.parse(value);
  return Number.isFinite(parsed) ? new Date(parsed).toISOString() : null;
}

function triState(value) {
  return value === true ? 'yes' : value === false ? 'no' : 'unknown';
}

export function projectConnectorStatus({ mcp, cliRoutes = [], readEvidence = {} } = {}) {
  const rows = Array.isArray(mcp?.servers) ? mcp.servers : [];
  const enabled = mcp?.enabled === true;
  const mcpRows = rows
    .filter(row => row && typeof row.id === 'string' && /^[a-z0-9][a-z0-9_-]{0,63}$/i.test(row.id))
    .map(row => {
      const state = MCP_STATES.has(row.state) ? row.state : 'unknown';
      const count = Number.isSafeInteger(row.toolCount) && row.toolCount >= 0 ? row.toolCount : null;
      const discovered = enabled && state === 'running' && count !== null && count > 0;
      const expected = row.id === 'vibes-app' ? EXPECTED_BUILTIN_TOOLS : null;
      const mismatch = discovered && expected !== null && count !== expected
        ? { sourceExpected: expected, runtimeDiscovered: count }
        : null;
      const evidence = readEvidence[row.id];
      const at = timestamp(evidence?.at);
      const read = at && evidence?.tool === 'vabes_board_status' && evidence?.ok === true ? 'success'
        : at && evidence?.tool === 'vabes_board_status' && evidence?.ok === false ? 'error' : 'unknown';
      return {
        id: row.id,
        label: typeof row.label === 'string' ? row.label.slice(0, 80) : row.id,
        locality: ['builtin', 'local', 'external'].includes(row.locality) ? row.locality : 'unknown',
        state: enabled ? state : 'off',
        discoveredTools: discovered ? count : null,
        discovery: discovered ? 'yes' : enabled && ['missing', 'error'].includes(state) ? 'no' : 'unknown',
        boardRead: read,
        lastBoardReadAt: read === 'success' ? at : null,
        mismatch,
      };
    });
  const cli = Array.isArray(cliRoutes) ? cliRoutes : [];
  const cliRows = cli
    .filter(row => row && typeof row.id === 'string' && /^[a-z0-9][a-z0-9_-]{0,63}$/i.test(row.id))
    .map(row => ({ id: row.id, installed: triState(row.installed), authenticated: triState(row.authenticated), quotaAvailable: triState(row.quotaAvailable) }));
  return { mcpEnabled: triState(mcp?.enabled), mcpRows, cliRows };
}
