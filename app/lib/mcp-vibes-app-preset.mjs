/** Must match VABES_MCP_BUILTIN_MARKER in mcp-host.mjs */
const VABES_MCP_BUILTIN_MARKER = 'vabes-mcp-builtin-entry';

export const CANONICAL_BUILTIN_MCP_ID = 'vabes';

/** Builtin loopback entry for MCP vibes.app (fs-ro port later). */
export function mcpVibesAppBuiltinPreset(opts) {
  return {
    id: opts?.id ?? CANONICAL_BUILTIN_MCP_ID,
    label: opts?.label ?? 'MCP Vabes',
    command: 'node',
    args: [VABES_MCP_BUILTIN_MARKER],
    locality: 'builtin',
    secretNames: [],
  };
}
