/** AUD-13 display: neutral origin badge for MCP-posted chat lines. */
export const MCP_ORIGIN_BADGE_RU = 'из Claude Code через MCP';
export const MCP_MESSAGE_STYLE_CLASS = 'chat-message-origin-mcp';

export function mcpOriginPresentation(event) {
  if (event?.origin !== 'mcp') return null;
  return {
    badge: MCP_ORIGIN_BADGE_RU,
    className: MCP_MESSAGE_STYLE_CLASS,
    untrusted: event?.untrusted !== false,
  };
}