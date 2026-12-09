import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

test('standalone report preset detection for day, week, month, quarter and custom ranges', () => {
  const source = fs.readFileSync(new URL('../monitor.mjs', import.meta.url), 'utf8');
  const start = source.indexOf('function calendarToday');
  const end = source.indexOf('function resolveStandaloneReport');
  const ctx = { Intl, Date, URLSearchParams };
  vm.createContext(ctx);
  vm.runInContext(`${source.slice(start, end)}
preset = (query, today) => detectStandaloneReportPreset(new URLSearchParams(query), today);
`, ctx);
  const today = '2026-11-29';
  assert.equal(ctx.preset({}, today), 'today');
  assert.equal(ctx.preset({ days: '7' }, today), 'week');
  assert.equal(ctx.preset({ from: '2026-11-29', to: '2026-11-29' }, today), 'today');
  assert.equal(ctx.preset({ from: '2026-11-23', to: '2026-11-29' }, today), 'week');
  assert.equal(ctx.preset({ from: '2026-11-01', to: '2026-11-29' }, today), 'month');
  assert.equal(ctx.preset({ from: '2026-10-01', to: '2026-11-29' }, today), 'quarter');
  assert.equal(ctx.preset({ from: '2026-10-15', to: '2026-11-20' }, today), 'custom');
});