/** Must match VABES_MCP_BUILTIN_MARKER in mcp-host.mjs */
const VABES_MCP_BUILTIN_MARKER = 'vabes-mcp-builtin-entry';

/** Builtin loopback entry for MCP vibes.app (fs-ro port later). */
export function mcpVibesAppBuiltinPreset(opts) {
  return {
    id: opts?.id ?? 'vibes-app',
    label: opts?.label ?? 'MCP vibes.app',
    command: 'node',
    args: [VABES_MCP_BUILTIN_MARKER],
    locality: 'builtin',
    secretNames: [],
  };
}
