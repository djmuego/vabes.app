import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { Readable } from 'node:stream';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { CSP_REPORT_ONLY_POLICY, handleMonitorCspReportApi } from './monitor-csp-report-api.mjs';
import { loopbackHeaders } from './loopback-test-headers.mjs';

const monitorPath = fileURLToPath(new URL('../monitor.mjs', import.meta.url));
const sampleBody = JSON.stringify({
  'csp-report': {
    'document-uri': 'http://127.0.0.1:7090/?token=secret',
    'violated-directive': 'script-src',
    'blocked-uri': 'inline',
    disposition: 'report',
  },
});

function tempReportPath() {
  return path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'vabes-csp-')), 'csp-report.jsonl');
}

async function postReport({ body, reportPath = tempReportPath(), rateState = { windowStart: 0, count: 0 }, bodyMax, fileMax, rateMax } = {}) {
  const req = Readable.from([Buffer.from(body)]);
  req.method = 'POST';
  req.url = '/api/csp-report';
  req.headers = { ...loopbackHeaders(7090), 'content-type': 'application/csp-report' };
  const res = { code: null, headersSent: false, writeHead(c) { this.code = c; this.headersSent = true; }, end() {} };
  const handled = await handleMonitorCspReportApi(req, res, { port: 7090, reportPath, rateState, bodyMax, fileMax, rateMax });
  return { handled, res, reportPath, rateState };
}

test('monitor index route ships Report-Only policy and no enforcing CSP header', () => {
  const src = fs.readFileSync(monitorPath, 'utf8');
  assert.match(src, /content-security-policy-report-only.*CSP_REPORT_ONLY_POLICY/s);
  assert.match(CSP_REPORT_ONLY_POLICY, /report-uri \/api\/csp-report/);
  assert.equal(src.includes("'content-security-policy':"), false);
  assert.notEqual(CSP_REPORT_ONLY_POLICY.replace('report-uri /api/csp-report', 'report-uri /gone'), CSP_REPORT_ONLY_POLICY);
});

test('POST /api/csp-report appends one sanitized line', async () => {
  const out = await postReport({ body: sampleBody });
  assert.equal(out.res.code, 204);
  const row = JSON.parse(fs.readFileSync(out.reportPath, 'utf8').trim());
  assert.equal(row.violatedDirective, 'script-src');
  assert.equal(row.documentPath, '/');
});

test('oversize body limit, caps, and malformed input', async () => {
  const strict = await postReport({ body: 'x'.repeat(9000), reportPath: tempReportPath(), bodyMax: 8192 });
  assert.equal(strict.res.code, 413);
  const loose = await postReport({ body: 'x'.repeat(9000), bodyMax: 999999 });
  assert.notEqual(loose.res.code, 413);
  const fullPath = tempReportPath();
  fs.writeFileSync(fullPath, 'x'.repeat(1024 * 1024));
  await postReport({ body: sampleBody, reportPath: fullPath, fileMax: 1024 * 1024 });
  assert.equal(fs.statSync(fullPath).size, 1024 * 1024);
  const writablePath = tempReportPath();
  await postReport({ body: sampleBody, reportPath: writablePath, fileMax: 1024 * 1024 + 50 });
  assert.ok(fs.readFileSync(writablePath, 'utf8').includes('script-src'));
  const ratePath = tempReportPath();
  const rateState = { windowStart: Date.now(), count: 0 };
  for (let i = 0; i < 3; i++) await postReport({ body: sampleBody, reportPath: ratePath, rateState, rateMax: 2 });
  assert.equal(fs.readFileSync(ratePath, 'utf8').trim().split('\n').filter(Boolean).length, 2);
  const badPath = tempReportPath();
  await postReport({ body: '{bad', reportPath: badPath });
  assert.equal(fs.existsSync(badPath), false);
});

test('document-uri query string is stripped', async () => {
  const reportPath = tempReportPath();
  const body = JSON.stringify({
    'csp-report': {
      'document-uri': 'http://127.0.0.1:7090/dashboard?x=1',
      'violated-directive': 'style-src',
      'blocked-uri': 'inline',
    },
  });
  await postReport({ body, reportPath });
  assert.equal(JSON.parse(fs.readFileSync(reportPath, 'utf8').trim()).documentPath, '/dashboard');
});