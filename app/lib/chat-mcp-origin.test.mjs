import test from 'node:test';
import assert from 'node:assert/strict';
import { MCP_ORIGIN_BADGE_RU, mcpOriginPresentation } from './chat-mcp-origin.mjs';

test('mcp origin badge is neutral and marked untrusted', () => {
  const view = mcpOriginPresentation({ origin: 'mcp', untrusted: true });
  assert.equal(view.badge, MCP_ORIGIN_BADGE_RU);
  assert.equal(view.untrusted, true);
  assert.equal(mcpOriginPresentation({ origin: 'user' }), null);
});