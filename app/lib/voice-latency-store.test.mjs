import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import {
  appendVoiceLatencyTurn,
  buildVoiceLatencyReport,
  setVoiceLatencyLogPathForTests,
  validateVoiceLatencyPayload,
} from './voice-latency-store.mjs';

const turnId = '11111111-1111-4111-8111-111111111111';

test('validateVoiceLatencyPayload rejects unknown fields and secrets', () => {
  const bad = validateVoiceLatencyPayload({
    turnId,
    engine: 'claude',
    outcome: 'ok',
    transcript: 'secret phrase',
  });
  assert.equal(bad.ok, false);
  assert.equal(bad.error, 'unknown-field');
});

test('appendVoiceLatencyTurn keeps last 50 only', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'vabes-voice-lat-'));
  const file = path.join(dir, 'turns.jsonl');
  setVoiceLatencyLogPathForTests(file);
  try {
    for (let i = 0; i < 55; i += 1) {
      appendVoiceLatencyTurn({
        time: new Date().toISOString(),
        turnId,
        engine: 'cursor',
        outcome: 'ok',
        dPlayingMs: i,
      });
    }
    const lines = fs.readFileSync(file, 'utf8').trim().split('\n');
    assert.equal(lines.length, 50);
    assert.match(lines[0], /"dPlayingMs":5/);
    const report = buildVoiceLatencyReport();
    assert.equal(report.totalSamples, 50);
    assert.equal(report.engines.cursor.samples, 50);
  } finally {
    setVoiceLatencyLogPathForTests(null);
    fs.rmSync(dir, { recursive: true, force: true });
  }
});