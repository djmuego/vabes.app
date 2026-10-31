import test from 'node:test';
import assert from 'node:assert/strict';
import { detectProviderLimit, providerLimitLabel } from './provider-limit.mjs';
const now = Date.parse('2026-11-01T10:00:00Z');
const observe = (text, rest = {}) => detectProviderLimit({ entries: [{ at: now - 1000, text }], now, ...rest });
test('only explicit provider evidence selects 5h or weekly; percentages are never invented', () => {
  const five = observe("You've hit your 5-hour usage limit; resets at 2026-11-01T12:00:00Z");
  assert.equal(five.window, '5h'); assert.equal(five.resetAt, '2026-11-01T12:00:00.000Z'); assert.equal(five.remainingPercent, null);
  assert.equal(observe('Weekly usage limit reached.').window, 'weekly');
  assert.equal(observe("You've hit your limit · resets 9pm").window, 'unknown');
  assert.equal(observe("You've hit your limit · resets 9pm").resetAt, null);
  assert.match(providerLimitLabel(five), /5 часов/);
});
test('known resets expire; newer successful work or a different attempt clears stale limits', () => {
  assert.equal(observe('Rate limit exceeded; resets at 2026-11-01T09:00:00Z'), null);
  assert.equal(observe('Rate limit exceeded', { successAt: now }), null);
  assert.equal(observe('Rate limit exceeded', { latestAttemptAt: now + 1 }), null);
  assert.equal(observe('Rate limit exceeded; retry after 120 seconds').resetAt, '2026-11-01T10:01:59.000Z');
});
test('daily iteration caps, real crashes and ordinary text are not provider quotas', () => {
  for (const text of ['cap reached: daily iteration limit reached', 'dailyMaxIterations=5', 'Process failed: exit=1', 'Cannot find executable', 'No report produced']) assert.equal(observe(text), null);
});
test('quota evidence is sanitized before leaving the parser', () => {
  const token = 'sk-' + 'A'.repeat(30); assert.ok(!observe('Rate limit exceeded ' + token).evidence.includes(token));
});
test('observed Claude session message has a documented five-hour window and explicit zoned reset', () => {
  const at = Date.parse('2026-11-01T19:00:00Z');
  const limit = detectProviderLimit({ provider: 'claude', entries: [{ at, text: "You've hit your session limit · resets 3:20am (Asia/Bangkok)" }], now: at + 1000 });
  assert.equal(limit.window, '5h'); assert.equal(limit.resetAt, '2026-11-01T20:20:00.000Z');
  assert.equal(detectProviderLimit({ provider: 'claude', entries: [{ at, text: "You've hit your session limit · resets 3:20am (Asia/Bangkok)" }], now: Date.parse('2026-11-01T20:21:00Z') }), null);
  assert.equal(detectProviderLimit({ provider: 'codex', entries: [{ at, text: "You've hit your session limit" }], now: at }).window, 'unknown');
});
