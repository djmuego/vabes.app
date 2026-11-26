import test from 'node:test';
import assert from 'node:assert/strict';
import { createRestartGate } from './monitor-restart-gate.mjs';

test('gate grants immediately when idle and defers while work is in flight', () => {
  let inFlight = 1;
  let clock = 0;
  const gate = createRestartGate({
    getInFlight: () => inFlight,
    now: () => clock,
    capMs: 10_000,
  });
  const deferred = gate.requestRestart({ reason: 'script', by: 'test' });
  assert.equal(deferred.granted, false);
  assert.ok(deferred.waitMs > 0);
  inFlight = 0;
  gate.tick();
  const granted = gate.requestRestart({ reason: 'script', by: 'test' });
  assert.equal(granted.granted, true);
  assert.equal(granted.waitMs, 0);
  assert.equal(gate.validateShutdown({ grantId: granted.grantId }).ok, true);
});

test('gate grants after cap even if work stays in flight', () => {
  let clock = 0;
  const gate = createRestartGate({
    getInFlight: () => 3,
    now: () => clock,
    capMs: 5_000,
  });
  gate.requestRestart({ reason: 'cap', by: 'test' });
  clock = 5_001;
  gate.tick();
  const out = gate.requestRestart({ reason: 'cap', by: 'test' });
  assert.equal(out.granted, true);
});