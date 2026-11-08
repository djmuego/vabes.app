/** Loopback MCP status API (W172). Supplement CLI; token + local Origin like chat. */
import { chatRequestAuthorized, LOCAL_ORIGIN_RX } from './monitor-chat-api.mjs';

export const MCP_API_PATHS = Object.freeze(['/api/mcp', '/api/mcp/refresh']);

function sendJson(res, obj, code = 200) {
  res.writeHead(code, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' });
  res.end(JSON.stringify(obj));
}

/**
 * @param {import('node:http').IncomingMessage} req
 * @param {import('node:http').ServerResponse} res
 * @param {{ token: string, host?: ReturnType<import('./mcp-host.mjs').createMcpHost>|null, log?: (m: string) => void }} deps
 */
export async function handleMcpApi(req, res, deps) {
  if (!deps.host) {
    sendJson(res, { ok: false, error: 'mcp-disabled', reason: 'stack-off' }, 503);
    return true;
  }
  const url = new URL(req.url || '/', 'http://127.0.0.1');
  const pathname = url.pathname;
  if (!MCP_API_PATHS.includes(pathname)) return false;
  const origin = req.headers?.origin || req.headers?.Origin || '';
  if (origin && !LOCAL_ORIGIN_RX.test(String(origin))) {
    res.writeHead(403);
    res.end('forbidden');
    return true;
  }
  if (!chatRequestAuthorized(req, deps.token)) {
    res.writeHead(403);
    res.end('forbidden');
    return true;
  }
  if (pathname === '/api/mcp' && req.method === 'GET') {
    sendJson(res, { ok: true, ...deps.host.list() });
    return true;
  }
  if (pathname === '/api/mcp/refresh' && req.method === 'POST') {
    try {
      const body = await deps.host.refresh();
      sendJson(res, { ok: true, ...body });
    } catch (e) {
      deps.log?.('mcp refresh error ' + String(e?.message || e));
      sendJson(res, { ok: false, error: 'refresh-failed' }, 500);
    }
    return true;
  }
  res.writeHead(405);
  res.end('method not allowed');
  return true;
}
