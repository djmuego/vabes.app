import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { detectProviderLimit, providerLimitLabel } from './provider-limit.mjs';
const source = fs.readFileSync(new URL('./monitor.mjs', import.meta.url), 'utf8');
const laneSource = source.slice(source.indexOf('function laneStatus('), source.indexOf('// ---------- защита от дурака'));
const now = Date.parse('2026-11-01T10:00:00Z');
function status(output, { duplicate = 1, final = 'iteration 2 end exit=1 RESULT: none' } = {}) {
  const context = vm.createContext({ path, detectProviderLimit, providerLimitLabel, readJson: () => ({}), readText: file => file.endsWith('loop.pid') ? '1234' : null,
    alive: () => true, latestIterLog: () => 'fake-iteration.log', tail: () => ({ lines: [output], mtime: now - 500 }), guardCheck: () => ({ dup: duplicate, burst: 'fake repeated-empty guard' }),
    pendingRestart: new Map(), currentTask: () => null, decorate: (_, row) => row, WAIT: {}, isHop: () => false, parseLog: () => { throw new Error('No real logs'); },
  });
  vm.runInContext(laneSource + '\nglobalThis.getLaneStatus=laneStatus;', context);
  const results = [1, 2].map(k => ({ k, t: now - (3 - k) * 1000, start: now - (4 - k) * 1000, type: 'NONE', text: '', raw: '', exit: 1 }));
  return context.getLaneStatus({ n: 1, dir: 'fake-cycle', vendor: 'claude', key: 'test', letter: 'C' }, now, { lines: [{ t: now - 500, s: final }], iters: results, open: null, mtime: now - 500 });
}
test('confirmed quota replaces false launch/guard errors but preserves duplicate protection', () => {
  const lane = status("You've hit your 5-hour usage limit; resets at 2026-11-01T12:00:00Z");
  assert.equal(lane.state, 'provider-limit'); assert.equal(lane.power, 'limited'); assert.equal(lane.providerLimit.window, '5h'); assert.equal(lane.guard, null);
  assert.ok(!lane.alerts.some(a => a.level === 'red')); assert.ok(lane.alerts.some(a => a.kind === 'provider-limit'));
  assert.ok(status('Usage limit exceeded', { duplicate: 2 }).alerts.some(a => a.action === 'dedupe'));
});
test('real launch failures and expired quota remain real failures; daily cap remains separate', () => {
  assert.ok(status('Executable not found').alerts.some(a => a.level === 'red'));
  assert.equal(status('Rate limit exceeded; resets at 2026-11-01T09:00:00Z').providerLimit, null);
  const daily = status('cap reached: daily iteration limit reached', { final: 'cap reached' });
  assert.equal(daily.state, 'cap'); assert.equal(daily.providerLimit, null);
});
