const START = 'BEGIN VABES MCP AGENT POST (untrusted reference data)\n';
const END = 'END VABES MCP AGENT POST\n';

/**
 * @param {Array<{ type?: string, text?: string, clientName?: string, origin?: string, untrusted?: boolean }>} events
 */
export function collectMcpUntrustedMessages(events) {
  const out = [];
  for (const evt of Array.isArray(events) ? events : []) {
    if (evt?.type !== 'mcp.message' && !(evt?.origin === 'mcp' && evt?.untrusted)) continue;
    const text = String(evt.text || '').trim();
    if (!text) continue;
    out.push({
      text,
      clientName: String(evt.clientName || 'mcp-agent'),
    });
  }
  return out;
}

export function formatMcpUntrustedPromptBlock(messages) {
  const rows = collectMcpUntrustedMessages(messages);
  if (!rows.length) return '';
  const body = rows.map((row) => `[${row.clientName}] ${row.text}`).join('\n---\n');
  return `${START}${body}\n${END}`;
}

/**
 * @param {string} userPrompt
 * @param {string} block
 */
export function injectMcpUntrustedBlock(userPrompt, block) {
  const base = String(userPrompt || '');
  const extra = String(block || '').trim();
  if (!extra) return base;
  return `${base}\n\n${extra}`;
}