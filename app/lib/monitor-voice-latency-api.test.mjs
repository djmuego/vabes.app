import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { handleMonitorVoiceLatencyApi } from './monitor-voice-latency-api.mjs';
import { setVoiceLatencyLogPathForTests } from './voice-latency-store.mjs';

const turnId = '22222222-2222-4222-8222-222222222222';

function mockRes() {
  let code = 0;
  let body = '';
  return {
    headersSent: false,
    setHeader() {},
    writeHead(c) { code = c; this.headersSent = true; },
    end(b) { body = b; },
    status: () => code,
    json: () => JSON.parse(body),
  };
}

test('voice-latency-report returns medians without transcript fields', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'vabes-vlat-rep-'));
  setVoiceLatencyLogPathForTests(path.join(dir, 't.jsonl'));
  try {
    const req = {
      method: 'GET',
      url: '/api/voice-latency-report',
      headers: { host: '127.0.0.1:7090', 'x-loops-token': 'tok' },
    };
    const res = mockRes();
    const handled = await handleMonitorVoiceLatencyApi(req, res, { token: 'tok', port: 7090 });
    assert.equal(handled, true);
    assert.equal(res.status(), 200);
    const json = res.json();
    assert.equal(json.titleRu, 'Задержка голоса');
    assert.equal(json.transcript, undefined);
    assert.deepEqual(json.engines, {});
  } finally {
    setVoiceLatencyLogPathForTests(null);
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('voice-latency-turn refuses unknown fields', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'vabes-vlat-api-'));
  setVoiceLatencyLogPathForTests(path.join(dir, 't.jsonl'));
  try {
    const body = Buffer.from(JSON.stringify({
      turnId, engine: 'claude', outcome: 'ok', prompt: 'hidden',
    }));
    const req = {
      method: 'POST',
      url: '/api/voice-latency-turn',
      headers: { host: '127.0.0.1:7090', 'content-type': 'application/json', 'x-loops-token': 'tok' },
      on(event, fn) {
        if (event === 'data') fn(body);
        if (event === 'end') fn();
      },
    };
    const res = mockRes();
    const handled = await handleMonitorVoiceLatencyApi(req, res, { token: 'tok', port: 7090 });
    assert.equal(handled, true);
    assert.equal(res.status(), 400);
    assert.equal(res.json().error, 'unknown-field');
  } finally {
    setVoiceLatencyLogPathForTests(null);
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('voice-latency-turn rejects oversized body and wrong content-type', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'vabes-vlat-lim-'));
  setVoiceLatencyLogPathForTests(path.join(dir, 't.jsonl'));
  try {
    const big = Buffer.alloc(3000, 'x');
    const req413 = {
      method: 'POST',
      url: '/api/voice-latency-turn',
      headers: { host: '127.0.0.1:7090', 'content-type': 'application/json', 'x-loops-token': 'tok' },
      on(event, fn) {
        if (event === 'data') fn(big);
        if (event === 'end') fn();
      },
    };
    const res413 = mockRes();
    await handleMonitorVoiceLatencyApi(req413, res413, { token: 'tok', port: 7090 });
    assert.equal(res413.status(), 413);
    assert.equal(res413.json().error, 'body-too-large');

    const req415 = {
      method: 'POST',
      url: '/api/voice-latency-turn',
      headers: { host: '127.0.0.1:7090', 'content-type': 'text/plain', 'x-loops-token': 'tok' },
      on() {},
    };
    const res415 = mockRes();
    await handleMonitorVoiceLatencyApi(req415, res415, { token: 'tok', port: 7090 });
    assert.equal(res415.status(), 415);
    assert.equal(res415.json().error, 'json-required');
  } finally {
    setVoiceLatencyLogPathForTests(null);
    fs.rmSync(dir, { recursive: true, force: true });
  }
});