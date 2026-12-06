import fs from 'node:fs';
import path from 'node:path';
import { authorizeLocalRequest, writeLocalForbidden } from './local-request-auth.mjs';

export const CSP_REPORT_ONLY_POLICY =
  "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; media-src 'self' data: blob:; font-src 'self'; connect-src 'self'; frame-src http: https:; worker-src 'self' blob:; object-src 'none'; base-uri 'none'; frame-ancestors 'self'; report-uri /api/csp-report";

const REPORT_TYPES = new Set([
  'application/csp-report',
  'application/reports+json',
  'application/json',
]);
const BODY_MAX = 8 * 1024;
const FILE_MAX = 1024 * 1024;
const RATE_MAX = 60;
const RATE_WINDOW_MS = 60_000;
const moduleRateState = { windowStart: 0, count: 0 };

function contentTypeAllowed(req) {
  const raw = String(req.headers?.['content-type'] || '').split(';')[0].trim().toLowerCase();
  return REPORT_TYPES.has(raw);
}

function documentPathOnly(uri) {
  if (!uri) return '';
  try {
    return new URL(String(uri)).pathname;
  } catch {
    const s = String(uri);
    const q = s.indexOf('?');
    return q >= 0 ? s.slice(0, q) : s;
  }
}

function blockedUriOnly(uri) {
  const value = String(uri || '');
  if (/^(inline|eval|data|blob)$/.test(value)) return value;
  if (/^(data|blob):/i.test(value)) return value.slice(0, value.indexOf(':')).toLowerCase();
  try {
    const url = new URL(value);
    return (url.origin === 'null' ? url.protocol : url.origin + url.pathname).slice(0, 200);
  } catch {
    return value.split(/[?#]/, 1)[0].slice(0, 200);
  }
}

function pickReportRecord(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const body = raw.body && typeof raw.body === 'object' ? raw.body : raw;
  const violated =
    body['violated-directive'] || body.violatedDirective || body.effectiveDirective || '';
  const blocked = blockedUriOnly(body['blocked-uri'] || body.blockedURL);
  const disposition = body.disposition || '';
  const documentPath = documentPathOnly(body['document-uri'] || body.documentURL || body.url || '');
  if (!violated && !blocked && !documentPath && !disposition) return null;
  return { violatedDirective: String(violated), blockedUri: blocked, documentPath, disposition: String(disposition) };
}

function parseReports(bodyText) {
  let data;
  try {
    data = JSON.parse(bodyText || 'null');
  } catch {
    return null;
  }
  if (data == null) return null;
  const records = [];
  if (Array.isArray(data)) {
    for (const item of data) {
      const rec = pickReportRecord(item);
      if (rec) records.push(rec);
    }
  } else if (typeof data === 'object') {
    if (data['csp-report']) {
      const rec = pickReportRecord(data['csp-report']);
      if (rec) records.push(rec);
    } else {
      const rec = pickReportRecord(data);
      if (rec) records.push(rec);
    }
  }
  return records.length ? records : null;
}

function appendReportLine(reportPath, record) {
  const dir = path.dirname(reportPath);
  fs.mkdirSync(dir, { recursive: true });
  const line = JSON.stringify({ at: new Date().toISOString(), ...record }) + '\n';
  fs.appendFileSync(reportPath, line, 'utf8');
}

export async function handleMonitorCspReportApi(req, res, opts) {
  if (req.method !== 'POST') return false;
  const pathname = req.url?.split('?')[0];
  if (pathname !== '/api/csp-report') return false;

  const auth = authorizeLocalRequest(req, { port: opts.port, requireToken: false, strictFetchSite: true });
  if (!auth.ok) {
    writeLocalForbidden(res);
    return true;
  }
  if (!contentTypeAllowed(req)) {
    res.writeHead(204);
    res.end();
    return true;
  }

  const bodyMax = opts.bodyMax ?? BODY_MAX;
  const fileMax = opts.fileMax ?? FILE_MAX;
  const rateMax = opts.rateMax ?? RATE_MAX;
  const rateState = opts.rateState ?? moduleRateState;
  const reportPath = opts.reportPath;

  const chunks = [];
  let total = 0;
  let oversize = false;
  await new Promise((resolve) => {
    req.on('data', (chunk) => {
      total += chunk.length;
      if (total > bodyMax) {
        oversize = true;
        req.destroy();
        resolve();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', resolve);
    req.on('error', () => resolve());
  });
  if (oversize) {
    res.writeHead(413);
    res.end();
    return true;
  }

  const bodyText = Buffer.concat(chunks).toString('utf8');
  const records = parseReports(bodyText);
  if (!records) {
    res.writeHead(204);
    res.end();
    return true;
  }

  const now = Date.now();
  const withinRate = (() => {
    if (!rateState.windowStart || now - rateState.windowStart >= RATE_WINDOW_MS) {
      rateState.windowStart = now;
      rateState.count = 0;
    }
    if (rateState.count >= rateMax) return false;
    rateState.count += 1;
    return true;
  })();

  let writable = true;
  try {
    writable = !fs.existsSync(reportPath) || fs.statSync(reportPath).size < fileMax;
  } catch {
    writable = false;
  }

  if (withinRate && writable) {
    try {
      for (const record of records) appendReportLine(reportPath, record);
    } catch {
      // never echo errors to client
    }
  }

  res.writeHead(204);
  res.end();
  return true;
}
