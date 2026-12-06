import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { mainMergeEvents } from './lib/report-main-merges.mjs';
import { USEFUL_TYPES, isReportBlock } from './lib/report-compact.mjs';

// Evaluate only report functions: importing monitor starts runtime services.
const source = fs.readFileSync(new URL('./monitor.mjs', import.meta.url), 'utf8');
const daySource = source.slice(source.indexOf('function dayReport()'), source.indexOf('function mdToHtml('));
const projectsSource = source.slice(source.indexOf('function tgProjects()'), source.indexOf('const telegram ='));
const mergeSource = fs.readFileSync(new URL('./lib/report-main-merges.mjs', import.meta.url), 'utf8');
const NOW = Date.parse('2026-12-07T00:22:00+08:00');
class FixedDate extends Date {
  constructor(...args) { super(...(args.length ? args : [NOW])); }
  static now() { return NOW; }
}
const start = new FixedDate(); start.setHours(0, 0, 0, 0);
const START = start.getTime();
let fixtureId = 0;

function fixture({ body = daySource, block = isReportBlock, fail = false, missing = false } = {}) {
  const id = ++fixtureId;
  const calls = [];
  const lanes = [{ n: 7, key: 'vabes', lane: 'Review', vendor: 'codex', state: 'stopped' }];
  const types = ['REVIEW', 'REVIEW', 'REVIEW', 'REVIEW', 'REVIEW', 'BLOCKED', 'AUDIT', 'INTEGRATE', 'APPLY', 'READY', 'RELEASE', 'IDLE', 'NONE', 'QA'];
  const iters = types.map((type, i) => ({ type, t: NOW, n: 7, raw: ['NO-GO', 'NOGO', 'VERDICT: NO-GO', 'GO then NO-GO', 'VERDICT: GO'][i] || '', item: 'lane-release' }));
  iters.push({ type: 'RELEASE', t: START - 1 }, { type: 'RELEASE', t: NOW + 1 });
  const state = { lanes, projects: [], bottlenecks: [], decisions: [], releasesToday: [iters[10]], blockedToday: [] };
  const before = JSON.stringify(state);
  const projects = { vabes: { name: 'Вабес' }, webmoon: { name: 'WebMoon' }, empty: { name: 'Пустой' } };
  const git = (repo, args) => {
    calls.push({ repo, args });
    assert.ok(['rev-parse', 'log'].includes(args[0]), 'read-only git commands only');
    if (fail) return null;
    if (args[0] === 'rev-parse') return `head-${id}`;
    assert.ok(args.includes('--first-parent'));
    assert.ok(args.includes('origin/main'));
    assert.ok(args.includes(`--since=${new Date(START).toISOString()}`));
    assert.ok(args.includes(`--until=${new Date(NOW).toISOString()}`));
    if (repo.includes('empty')) return '';
    const times = repo.includes('vabes') ? [START, NOW, START - 1000, NOW + 1000] : [NOW];
    return times.map((t, i) => `${String(i + 1).repeat(40)}\t${t / 1000}\tFixture landing`).join('\n');
  };
  const context = vm.createContext({
    Date: FixedDate, cfg: { projects, lanes }, USEFUL_TYPES, isReportBlock: block,
    status: () => state, parseLog: () => ({ iters }),
    mainMergeEvents: (p, options) => mainMergeEvents(p, {
      ...options, git, exists: () => !missing,
      paths: Object.fromEntries(Object.keys(projects).map(key => [key, [`fixture-${id}-${key}`]])),
    }),
  });
  vm.runInContext(projectsSource + '\n' + body + '\nglobalThis.report = dayReport;', context);
  const md = context.report();
  assert.equal(JSON.stringify(state), before, 'status lists remain unmodified');
  return { md, calls, repeat: () => context.report() };
}

function assertCounts(md) {
  assert.match(md, /Итераций: \*\*14\*\*, полезных: \*\*71%\*\*/);
  assert.match(md, /Выпусков в main: \*\*4\*\*, блоков: \*\*5\*\*/);
  assert.ok(md.includes('| Codex | 14 | 71% | 1 | 5 |'));
  assert.ok(md.includes('| 7 · Review | 14 | 71% | 1 | 5 | остановлен |'));
  const vabes = md.split('## Вабес\n')[1]?.split('## WebMoon')[0] || '';
  assert.ok(vabes.includes('| 0 · main | 0 | — | 2 | 0 | — |'));
  const webmoon = md.split('## WebMoon\n')[1]?.split('## Пустой')[0] || '';
  assert.ok(webmoon.includes('| 0 · main | 0 | — | 1 | 0 | — |'));
  assert.doesNotMatch(md.split('## Пустой\n')[1], /0 · main/);
}

test('day report uses fake main landings per configured project and shared lane classifiers', () => {
  const { md } = fixture();
  assertCounts(md);
  assert.match(md, /Выпуски:\n- .* lane-release/);
  assert.doesNotMatch(md, /Fixture landing/, 'detail list remains loop.log-only');
});

test('day report excludes old and future events and reuses cached logs for an identical window', () => {
  const f = fixture();
  assertCounts(f.md);
  assert.equal(f.repeat(), f.md);
  assert.equal(f.calls.filter(c => c.args[0] === 'log').length, 3);
  assert.equal(f.calls.filter(c => c.args[0] === 'rev-parse').length, 6);
});

test('unavailable local git or missing repo leaves the lane report usable', () => {
  for (const options of [{ fail: true }, { missing: true }]) {
    const { md, calls } = fixture(options);
    assert.doesNotMatch(md, /0 · main/);
    assert.match(md, /Выпусков в main: \*\*1\*\*, блоков: \*\*5\*\*/);
    if (options.missing) assert.equal(calls.length, 0);
  }
});

function fakeRunner(execFileSync, body = mergeSource) {
  const context = vm.createContext({ execFileSync });
  vm.runInContext(body.slice(body.indexOf('const TIMEOUT_MS'), body.indexOf('export function parseMainLog')).replace('export function', 'function'), context);
  return context.runGit;
}

function assertRunner(body = mergeSource) {
  const run = fakeRunner((command, args, options) => {
    assert.equal(command, 'git');
    assert.deepEqual(Array.from(args), ['-C', 'fixture-repo', '--no-optional-locks', 'log', '--first-parent', 'origin/main']);
    assert.ok(options.timeout > 0 && options.timeout <= 3000);
    assert.equal(options.windowsHide, true);
    return 'fixture-output';
  }, body);
  assert.equal(run('fixture-repo', ['log', '--first-parent', 'origin/main']), 'fixture-output');
  for (const code of ['ETIMEDOUT', 'ENOENT', 128]) {
    assert.equal(fakeRunner(() => { throw Object.assign(new Error('fake git failure'), { code }); }, body)('fixture-repo', ['log']), null);
  }
}

test('existing git runner enforces timeout, read-only arguments and failure fallback', () => {
  assertRunner();
});

test('mutations: missing main rows, GO-first classifier and divergent usefulness are detected', () => {
  const noMain = daySource.replace('const main = mainMergeEvents(projects, { fromT, toT, inRange, eventDay: (t) => new Date(t).toLocaleDateString(\'sv-SE\') });', 'const main = [];');
  assert.notEqual(noMain, daySource);
  assert.throws(() => assertCounts(fixture({ body: noMain }).md), assert.AssertionError);
  const goFirst = event => /\bGO\b/.test(event.raw || '') ? false : isReportBlock(event);
  assert.throws(() => assertCounts(fixture({ block: goFirst }).md), assert.AssertionError);
  const allUseful = daySource.replace('USEFUL_TYPES.has(r.type)', "!['BLOCKED', 'NONE', 'IDLE'].includes(r.type)");
  assert.notEqual(allUseful, daySource);
  assert.throws(() => assertCounts(fixture({ body: allUseful }).md), assert.AssertionError);
});

test('mutations: fetching, missing timeout and throwing on git failure are detected', () => {
  for (const [before, after] of [
    ["'--no-optional-locks', ...args", "'--no-optional-locks', 'fetch'"],
    ['timeout: TIMEOUT_MS', 'timeout: 0'],
    ['catch { return null; }', 'catch (error) { throw error; }'],
  ]) {
    const mutant = mergeSource.replace(before, after);
    assert.notEqual(mutant, mergeSource);
    assert.throws(() => assertRunner(mutant));
  }
});
