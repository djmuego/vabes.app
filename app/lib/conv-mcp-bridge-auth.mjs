/** AUD-13: accept MCP chat HTTP calls with the bridge token only (never the page token). */
import { authorizeLocalRequest } from './local-request-auth.mjs';

export function convRequestUsesBridgeToken(req) {
  const raw = req.headers?.['x-vabes-bridge-token'];
  return raw !== undefined && raw !== null && String(raw).length > 0;
}

export function authorizeConvMcpBridge(req, deps) {
  const expected = deps?.bridgeToken ?? process.env.VABES_MCP_BRIDGE_TOKEN;
  if (!expected) return { ok: false, reason: 'bridge-unconfigured' };
  const got = String(req.headers?.['x-vabes-bridge-token'] || '');
  if (!got || got !== String(expected)) return { ok: false, reason: 'forbidden' };
  const port = Number(deps?.port || 7090);
  const local = authorizeLocalRequest(req, { token: deps?.token || '', port, requireToken: false });
  if (!local.ok) return { ok: false, reason: 'forbidden' };
  return { ok: true };
}

export function authorizeConversationRequest(req, deps) {
  if (convRequestUsesBridgeToken(req)) return authorizeConvMcpBridge(req, deps);
  const port = Number(deps.port || 7090);
  return authorizeLocalRequest(req, { token: deps.token, port, requireToken: true }).ok
    ? { ok: true }
    : { ok: false, reason: 'forbidden' };
}