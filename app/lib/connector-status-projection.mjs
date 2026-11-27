// Presentation data only: a discovered MCP server is not proof of a successful tool read.
const EXPECTED_BUILTIN_TOOLS = 9;
const BUILTIN_MCP_IDS = new Set(['vibes-app', 'vabes']);
const MCP_STATES = new Set(['off', 'running', 'missing', 'error']);
const SUBSCRIPTION_CLI_IDS = new Set(['cursor', 'codex']);

function timestamp(value) {
  if (typeof value !== 'string' || value.length < 19) return null;
  if (value[4] !== '-' || value[7] !== '-' || value[10] !== 'T') return null;
  const parsed = Date.parse(value);
  return Number.isFinite(parsed) ? new Date(parsed).toISOString() : null;
}

function triState(value) {
  return value === true ? 'yes' : value === false ? 'no' : 'unknown';
}

function isSubscriptionCliRow(row) {
  return row?.subscriptionCli != null || SUBSCRIPTION_CLI_IDS.has(row?.id);
}

function builtinServerId(id) {
  return BUILTIN_MCP_IDS.has(id) ? id : id;
}

function mapMcpRow(row, enabled, readEvidence) {
  const state = MCP_STATES.has(row.state) ? row.state : 'unknown';
  const count = Number.isSafeInteger(row.toolCount) && row.toolCount >= 0 ? row.toolCount : null;
  const discovered = enabled && state === 'running' && count !== null && count > 0;
  const canonical = builtinServerId(row.id);
  const expected = canonical === 'vibes-app' || canonical === 'vabes' ? EXPECTED_BUILTIN_TOOLS : null;
  const mismatch = discovered && expected !== null && count !== expected
    ? { sourceExpected: expected, runtimeDiscovered: count }
    : null;
  const evidence = readEvidence[row.id] || readEvidence[canonical];
  const at = timestamp(evidence?.at);
  const read = at && evidence?.tool === 'vabes_board_status' && evidence?.ok === true ? 'success'
    : at && evidence?.tool === 'vabes_board_status' && evidence?.ok === false ? 'error' : 'unknown';
  return {
    id: canonical,
    label: typeof row.label === 'string' ? row.label.slice(0, 80) : canonical,
    locality: ['builtin', 'local', 'external'].includes(row.locality) ? row.locality : 'unknown',
    state: enabled ? state : 'off',
    discoveredTools: discovered ? count : null,
    discovery: discovered ? 'yes' : enabled && ['missing', 'error'].includes(state) ? 'no' : 'unknown',
    boardRead: read,
    lastBoardReadAt: read === 'success' ? at : null,
    mismatch,
    notInstalled: state === 'missing',
  };
}

function mapProviderRow(id, row = {}) {
  const failure = row.lastFailure && typeof row.lastFailure === 'object' ? row.lastFailure : null;
  return {
    id,
    available: row.available === true,
    blockedUntil: row.blockedUntil ?? null,
    lastFailure: failure ? {
      at: failure.at ?? null,
      class: failure.class ?? null,
      retryAt: failure.retryAt ?? null,
    } : null,
  };
}

export function projectConnectorStatus({ mcp, providers = {}, cliRoutes = [], readEvidence = {} } = {}) {
  const rows = Array.isArray(mcp?.servers) ? mcp.servers : [];
  const enabled = mcp?.enabled === true;
  const realMcp = rows.filter((row) => row && !isSubscriptionCliRow(row));
  const mcpRows = realMcp
    .filter((row) => typeof row.id === 'string' && /^[a-z0-9][a-z0-9_-]{0,63}$/i.test(row.id))
    .map((row) => mapMcpRow(row, enabled, readEvidence));
  const providerRows = Object.entries(providers)
    .filter(([id]) => typeof id === 'string')
    .map(([id, row]) => mapProviderRow(id, row));
  const cli = Array.isArray(cliRoutes) ? cliRoutes : [];
  const cliRows = cli
    .filter((row) => row && typeof row.id === 'string' && /^[a-z0-9][a-z0-9_-]{0,63}$/i.test(row.id))
    .map((row) => ({ id: row.id, installed: triState(row.installed), authenticated: triState(row.authenticated), quotaAvailable: triState(row.quotaAvailable) }));
  const expectedMcp = mcpRows.filter((row) => !row.notInstalled).length;
  const connectedMcp = mcpRows.filter((row) => row.state === 'running').length;
  return {
    mcpEnabled: triState(mcp?.enabled),
    mcpRows,
    providerRows,
    cliRows,
    mcpSummary: { connected: connectedMcp, expected: expectedMcp, label: `${connectedMcp} of ${expectedMcp}` },
  };
}