import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createEscalationLedger } from './escalation-ledger.mjs';

const TWELVE_HOURS = 12 * 60 * 60 * 1000;

function tempLedger() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'esc-ledger-'));
  const file = path.join(dir, 'escalations.jsonl');
  return { dir, file };
}

test('restart over the same file does not escalate again', () => {
  const { file, dir } = tempLedger();
  const t0 = 1_700_000_000_000;
  const a = createEscalationLedger({ file });
  assert.equal(a.shouldEscalate('DEC-42', t0), true);
  a.recordEscalation('DEC-42', t0);
  assert.equal(a.shouldEscalate('DEC-42', t0 + 60_000), false);

  const b = createEscalationLedger({ file });
  assert.equal(b.shouldEscalate('DEC-42', t0 + 120_000), false);
  fs.rmSync(dir, { recursive: true, force: true });
});

test('repeat after twelve hours increments counter and keeps one logical record', () => {
  const { file, dir } = tempLedger();
  const t0 = 1_700_000_000_000;
  const ledger = createEscalationLedger({ file });
  ledger.recordEscalation('ASK-1', t0);
  assert.equal(ledger.shouldEscalate('ASK-1', t0 + TWELVE_HOURS - 1), false);
  assert.equal(ledger.shouldEscalate('ASK-1', t0 + TWELVE_HOURS), true);
  const row = ledger.recordEscalation('ASK-1', t0 + TWELVE_HOURS);
  assert.equal(row.count, 2);
  assert.equal(row.firstAt, t0);
  assert.equal(ledger.get('ASK-1').count, 2);
  fs.rmSync(dir, { recursive: true, force: true });
});

test('damaged last JSONL line is skipped, not fatal', () => {
  const { file, dir } = tempLedger();
  const t0 = 1_700_000_000_000;
  fs.writeFileSync(
    file,
    `${JSON.stringify({ id: 'X-1', firstAt: t0, count: 1, lastAt: t0 })}\n{broken\n`,
    'utf8',
  );
  const ledger = createEscalationLedger({ file });
  assert.equal(ledger.get('X-1').count, 1);
  assert.equal(ledger.shouldEscalate('X-1', t0 + 1), false);
  fs.rmSync(dir, { recursive: true, force: true });
});