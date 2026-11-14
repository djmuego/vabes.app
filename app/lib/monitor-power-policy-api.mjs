import { POWER_MODES } from './windows-power-policy.mjs';

const LOCAL_ORIGIN = /^http:\/\/(?:127\.0\.0\.1|localhost):\d+$/;
const MODE_SET = new Set(POWER_MODES);
const MAX_BODY_BYTES = 1024;

function json(res, code, body) {
  res.writeHead(code, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' });
  res.end(JSON.stringify(body));
}

function authorized(req, token) {
  const origin = req.headers?.origin || '';
  return req.headers?.['x-loops-token'] === token && (!origin || LOCAL_ORIGIN.test(origin));
}

function readBoundedBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let length = 0;
    let oversized = false;
    req.on('data', (chunk) => {
      length += chunk.length;
      if (length > MAX_BODY_BYTES) { oversized = true; return; }
      if (!oversized) chunks.push(chunk);
    });
    req.on('end', () => oversized ? reject(new Error('body-too-large')) : resolve(Buffer.concat(chunks).toString('utf8')));
    req.on('error', () => reject(new Error('request-error')));
  });
}

/** Handle only the dedicated, authenticated local power-policy route. */
export async function handleMonitorPowerPolicyApi(req, res, { token, controller }) {
  if (req.url?.split('?')[0] !== '/api/power-policy') return false;
  if (!authorized(req, token)) { json(res, 403, { ok: false, error: 'forbidden' }); return true; }
  if (req.method === 'GET') {
    json(res, 200, { ok: true, ...controller.status() });
    return true;
  }
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'GET, POST');
    json(res, 405, { ok: false, error: 'method-not-allowed' });
    return true;
  }
  if (!/^application\/json(?:\s*;|$)/i.test(String(req.headers?.['content-type'] || ''))) {
    json(res, 415, { ok: false, error: 'json-required' });
    return true;
  }
  let raw;
  try { raw = await readBoundedBody(req); }
  catch (error) { json(res, error.message === 'body-too-large' ? 413 : 400, { ok: false, error: error.message }); return true; }
  let body;
  try { body = JSON.parse(raw); }
  catch { json(res, 400, { ok: false, error: 'bad-json' }); return true; }
  if (!body || Array.isArray(body) || typeof body !== 'object' || Object.keys(body).length !== 1 || !MODE_SET.has(body.mode)) {
    json(res, 400, { ok: false, error: 'invalid-mode' });
    return true;
  }
  try {
    const result = await controller.requestMode(body.mode);
    json(res, result.ok ? 200 : result.error === 'unsupported-platform' ? 501 : 503, result);
  } catch {
    json(res, 503, { ok: false, error: 'power-policy-unavailable', ...controller.status() });
  }
  return true;
}
