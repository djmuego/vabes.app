import { authorizeLocalRequest } from './local-request-auth.mjs';
import { appendVoiceLatencyTurn, buildVoiceLatencyReport, validateVoiceLatencyPayload } from './voice-latency-store.mjs';

const MAX_BODY_BYTES = 2048;

function json(res, code, body) {
  res.writeHead(code, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' });
  res.end(JSON.stringify(body));
}

function authorized(req, token, port = 7090) {
  return authorizeLocalRequest(req, { token, port, requireToken: true }).ok;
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

export async function handleMonitorVoiceLatencyApi(req, res, { token, port = 7090 }) {
  const pathOnly = req.url?.split('?')[0];
  if (pathOnly === '/api/voice-latency-report') {
    if (req.method !== 'GET') {
      res.setHeader('Allow', 'GET');
      json(res, 405, { ok: false, error: 'method-not-allowed' });
      return true;
    }
    if (!authorized(req, token, port)) { json(res, 403, { ok: false, error: 'forbidden' }); return true; }
    json(res, 200, { ok: true, ...buildVoiceLatencyReport() });
    return true;
  }
  if (pathOnly !== '/api/voice-latency-turn') return false;
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    json(res, 405, { ok: false, error: 'method-not-allowed' });
    return true;
  }
  if (!authorized(req, token, port)) { json(res, 403, { ok: false, error: 'forbidden' }); return true; }
  if (!/^application\/json(?:\s*;|$)/i.test(String(req.headers?.['content-type'] || ''))) {
    json(res, 415, { ok: false, error: 'json-required' });
    return true;
  }
  let raw;
  try { raw = await readBoundedBody(req); }
  catch (error) {
    json(res, error.message === 'body-too-large' ? 413 : 400, { ok: false, error: error.message });
    return true;
  }
  let body;
  try { body = JSON.parse(raw); }
  catch { json(res, 400, { ok: false, error: 'bad-json' }); return true; }
  const checked = validateVoiceLatencyPayload(body);
  if (!checked.ok) {
    json(res, 400, { ok: false, error: checked.error, field: checked.field || null });
    return true;
  }
  appendVoiceLatencyTurn(checked.row);
  json(res, 200, { ok: true });
  return true;
}