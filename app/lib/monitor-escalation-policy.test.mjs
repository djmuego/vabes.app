import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createMonitorEscalationPolicy, escalationLedgerId } from './monitor-escalation-policy.mjs';

test('ledger id is project-scoped', () => {
  assert.equal(escalationLedgerId('vabes', { id: 'ASK-1' }), 'vabes:ASK-1');
});

test('repeat within twelve hours is refused', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'esc-pol-'));
  const file = path.join(dir, 'esc.jsonl');
  const t0 = 1_700_000_000_000;
  let now = t0;
  const policy = createMonitorEscalationPolicy({ file, now: () => now });
  assert.equal(policy.shouldEscalate('p', { id: 'D-1' }), true);
  policy.recordHandoff('p', { id: 'D-1' });
  assert.equal(policy.shouldEscalate('p', { id: 'D-1' }), false);
  now = t0 + 12 * 60 * 60 * 1000;
  assert.equal(policy.shouldEscalate('p', { id: 'D-1' }), true);
  fs.rmSync(dir, { recursive: true, force: true });
});

test('restart over the same ledger file does not allow another handoff', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'esc-pol-rs-'));
  const file = path.join(dir, 'esc.jsonl');
  const t0 = 1_700_000_000_000;
  const first = createMonitorEscalationPolicy({ file, now: () => t0 });
  assert.equal(first.shouldEscalate('p', { id: 'D-2' }), true);
  first.recordHandoff('p', { id: 'D-2' });
  const second = createMonitorEscalationPolicy({ file, now: () => t0 + 60_000 });
  assert.equal(second.shouldEscalate('p', { id: 'D-2' }), false);
  fs.rmSync(dir, { recursive: true, force: true });
});