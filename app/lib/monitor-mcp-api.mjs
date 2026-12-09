/** Loopback MCP status API (W172). Supplement CLI; token + local Origin like chat. */
import { authorizeLocalRequest } from './local-request-auth.mjs';

function resolveRequestPort(req, deps) {
  if (deps.port != null) return Number(deps.port);
  const host = String(req?.headers?.host || '');
  const m = host.match(/:(\d+)$/);
  return m ? Number(m[1]) : 7090;
}

function denyUnlessMcpAuthorized(req, res, deps) {
  const auth = authorizeLocalRequest(req, {
    token: deps.token,
    port: resolveRequestPort(req, deps),
    requireToken: true,
  });
  if (!auth.ok) {
    res.writeHead(403);
    res.end('forbidden');
    return false;
  }
  return true;
}

export const MCP_API_PATHS = Object.freeze(['/api/mcp', '/api/mcp/refresh']);

function sendJson(res, obj, code = 200) {
  res.writeHead(code, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' });
  res.end(JSON.stringify(obj));
}

/**
 * @param {import('node:http').IncomingMessage} req
 * @param {import('node:http').ServerResponse} res
 * @param {{ token: string, port?: number, host?: ReturnType<import('./mcp-host.mjs').createMcpHost>|null, log?: (m: string) => void }} deps
 */
export async function handleMcpApi(req, res, deps) {
  if (!deps.host) {
    sendJson(res, { ok: false, error: 'mcp-disabled', reason: 'stack-off' }, 503);
    return true;
  }
  const url = new URL(req.url || '/', 'http://127.0.0.1');
  const pathname = url.pathname;
  if (!MCP_API_PATHS.includes(pathname)) return false;
  if (!denyUnlessMcpAuthorized(req, res, deps)) return true;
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
