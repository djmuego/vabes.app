import test from 'node:test';
import assert from 'node:assert/strict';
import {
  OWL_API_BODY_LIMIT_BYTES,
  checkOwlBodyBeforeSend,
  clipPlanningHistoryText,
  clipPlanningHistoryRows,
  estimateUtf8JsonBytes,
  parseOwlHttpResponse,
} from './owl-api-transport.mjs';

test('clipPlanningHistoryText caps each row at 4000 characters', () => {
  const long = 'я'.repeat(5000);
  assert.equal(clipPlanningHistoryText(long).length, 4000);
  assert.equal(clipPlanningHistoryText('short'), 'short');
});

test('planningContextRows output is clipped via clipPlanningHistoryRows', () => {
  const rows = clipPlanningHistoryRows([{ role: 'user', text: 'x'.repeat(8000) }]);
  assert.equal(rows[0].text.length, 4000);
});

test('checkOwlBodyBeforeSend rejects packs over 512 KiB before fetch', () => {
  const huge = { op: 'chat', text: 'z'.repeat(600_000) };
  const gate = checkOwlBodyBeforeSend(huge, 'ru');
  assert.equal(gate.ok, false);
  assert.equal(gate.error, 'too-large');
  assert.match(gate.message, /Сообщение слишком большое/);
  assert.ok(gate.bytes > OWL_API_BODY_LIMIT_BYTES);
});

test('parseOwlHttpResponse maps JSON 413 too-large without throwing', async () => {
  const res = {
    ok: false,
    status: 413,
    statusText: 'Payload Too Large',
    headers: { get: () => 'application/json' },
    json: async () => ({
      ok: false,
      error: 'too-large',
      limitBytes: OWL_API_BODY_LIMIT_BYTES,
      gotBytes: 600_000,
      message: 'test',
    }),
  };
  const out = await parseOwlHttpResponse(res, 'en');
  assert.equal(out.ok, false);
  assert.equal(out.error, 'too-large');
  assert.equal(out.status, 413);
  assert.equal(out.message, 'test');
});

test('parseOwlHttpResponse surfaces HTTP 500 text instead of a connection error', async () => {
  const res = {
    ok: false,
    status: 500,
    statusText: 'Internal Server Error',
    headers: { get: () => 'text/plain' },
    text: async () => 'provider exploded',
  };
  const out = await parseOwlHttpResponse(res, 'ru');
  assert.equal(out.ok, false);
  assert.match(out.message, /^HTTP 500:/);
});

test('mutation guard: body limit must stay 512 KiB', () => {
  const broken = String(OWL_API_BODY_LIMIT_BYTES).replace('524288', '65536');
  assert.notEqual(Number(broken), OWL_API_BODY_LIMIT_BYTES);
});

test('estimateUtf8JsonBytes counts Cyrillic as two bytes', () => {
  assert.ok(estimateUtf8JsonBytes({ text: 'а' }) > estimateUtf8JsonBytes({ text: 'a' }));
});