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
    assert.equal(report.engines.cursor.medianDPlayingMs, 30);
  } finally {
    setVoiceLatencyLogPathForTests(null);
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('buildVoiceLatencyReport returns null medians until five samples', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'vabes-voice-lat-med-'));
  const file = path.join(dir, 'turns.jsonl');
  setVoiceLatencyLogPathForTests(file);
  try {
    for (let i = 0; i < 4; i += 1) {
      appendVoiceLatencyTurn({
        time: new Date().toISOString(),
        turnId,
        engine: 'claude',
        outcome: 'ok',
        dPlayingMs: 10 + i,
        dAnswerMs: 20 + i,
      });
    }
    const few = buildVoiceLatencyReport();
    assert.equal(few.engines.claude.medianDPlayingMs, null);
    assert.equal(few.engines.claude.medianDAnswerMs, null);
    appendVoiceLatencyTurn({
      time: new Date().toISOString(),
      turnId,
      engine: 'claude',
      outcome: 'ok',
      dPlayingMs: 14,
      dAnswerMs: 24,
    });
    const enough = buildVoiceLatencyReport();
    assert.equal(typeof enough.engines.claude.medianDPlayingMs, 'number');
    assert.equal(typeof enough.engines.claude.medianDAnswerMs, 'number');
  } finally {
    setVoiceLatencyLogPathForTests(null);
    fs.rmSync(dir, { recursive: true, force: true });
  }
});