import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';

const code = ts.transpileModule(fs.readFileSync(new URL('../src/live/citySystemVoice.ts', import.meta.url), 'utf8'), {
  compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS },
}).outputText;
const base = Date.parse('2026-11-10T09:00:00+07:00');
const revision = 'a'.repeat(64);
const build = (at = base, id = 'build-1') => ({
  kind: 'system.build.passed', id, projectKey: 'vabes', completedAt: at, revision, evidence: { artifactSha256: 'b'.repeat(64) },
});
const check = (at = base) => ({
  kind: 'system.tests.passed', id: 'checks-1', projectKey: 'vabes', completedAt: at, revision, evidence: { suite: 'hub-required' },
});
const question = (at = base, id = 'decision-1') => ({
  key: 'vabes', id, since: new Date(at).toISOString(), answered: null, escalated: null, what: 'Never spoken',
});

function fixture({ storage = new Map(), locks, elapsed = 0 } = {}) {
  let now = base + elapsed;
  let id = 0;
  const timers = new Map();
  const events = new Map();
  const calls = [];
  const preferences = { speech: true, humanVolume: 30 };
  const add = (name, fn) => events.set(name, fn);
  const document = { hidden: false, addEventListener: add };
  const module = { exports: {} };
  const audio = { result: 'spoken' };
  let preferencesChanged;
  vm.runInNewContext(code, {
    module, exports: module.exports, document, Date: { now: () => now, parse: Date.parse },
    window: {
      addEventListener: add, navigator: { locks },
      setTimeout(fn, delay) { const token = ++id; timers.set(token, { at: now + delay, fn }); return token; },
      clearTimeout(token) { timers.delete(token); },
      localStorage: { getItem: key => storage.get(key), setItem: (key, value) => storage.set(key, value) },
    },
    require(name) {
      assert.equal(name, './cityPerformance');
      return {
        getCityPreferences: () => preferences,
        subscribeCityPreferences: fn => { preferencesChanged = fn; },
        playCitySystemVoice(text) { if (audio.result === 'spoken') calls.push(text); return audio.result; },
      };
    },
  });
  const observe = module.exports.observeCitySystemVoice;
  return {
    audio, calls, timers, observe,
    poll(values = {}, projectKey) { observe({ now, decisions: [], systemEvents: [], ...values }, projectKey); },
    setPreferences(update) { Object.assign(preferences, update); preferencesChanged(); },
    hide(hidden) { document.hidden = hidden; events.get('visibilitychange')(); },
    async advance(ms) {
      const end = now + ms;
      while (timers.size) {
        const [token, next] = [...timers].sort(([, a], [, b]) => a.at - b.at)[0];
        if (next.at > end) break;
        timers.delete(token);
        now = next.at;
        next.fn();
        await Promise.resolve();
      }
      now = end;
      await Promise.resolve();
    },
  };
}

test('each confirmed event speaks once through the single system channel, with questions first', async () => {
  const f = fixture();
  f.poll({ decisions: [question(base, 'historical')], systemEvents: [build(base, 'historical')] });
  assert.deepEqual(f.calls, []);
  const events = { decisions: [question()], systemEvents: [build(), check()] };
  f.poll(events);
  await f.advance(1500);
  assert.deepEqual(f.calls, ['Нужен ваш ответ.', 'Сборка готова.', 'Проверки пройдены.']);
  f.poll(events);
  await f.advance(1500);
  assert.equal(f.calls.length, 3);
});

test('generic success, readiness, incomplete receipts, answered or delegated questions stay silent', async () => {
  const f = fixture();
  f.poll();
  f.poll({
    decisions: [
      { ...question(), answered: { at: base } },
      { ...question(base, 'delegated'), escalated: { at: base } },
      { ...question(base, 'missing-confirmation'), answered: undefined },
      question(base - 60_000, 'stale'),
    ],
    systemEvents: [
      { ...build(), evidence: {} }, { ...build(base, 'future'), completedAt: base + 1_000 },
      { ...check(), evidence: { suite: 'ad-hoc' } }, { ...build(), kind: 'RELEASE' },
    ],
    projects: [{ key: 'vabes', readiness: 100 }],
    feed: [{ type: 'DONE', exit: 0, text: 'Сборка готова.' }],
  });
  await f.advance(1500);
  assert.deepEqual(f.calls, []);
});

test('open questions are revalidated while the shared audio channel is busy', async () => {
  const f = fixture();
  f.poll();
  f.audio.result = 'busy';
  f.poll({ decisions: [question()], systemEvents: [check()] });
  f.poll({ decisions: [{ ...question(), answered: { at: base } }], systemEvents: [check()] });
  f.audio.result = 'spoken';
  await f.advance(1000);
  assert.deepEqual(f.calls, ['Проверки пройдены.']);
  f.poll({ decisions: [question()], systemEvents: [check()] });
  await f.advance(1000);
  assert.equal(f.calls.length, 1);
});

test('mute, lost connection and hidden tab discard pending clips and reconnect stays quiet', async () => {
  for (const interrupt of ['volume', 'speech', 'lost', 'hidden']) {
    const f = fixture();
    const active = { decisions: [question()], systemEvents: [build()] };
    f.poll();
    f.audio.result = 'busy';
    f.poll(active);
    if (interrupt === 'volume') f.setPreferences({ humanVolume: 0 });
    if (interrupt === 'speech') f.setPreferences({ speech: false });
    if (interrupt === 'lost') f.observe(null);
    if (interrupt === 'hidden') f.hide(true);
    f.audio.result = 'spoken';
    await f.advance(2500);
    f.setPreferences({ speech: true, humanVolume: 30 });
    f.hide(false);
    f.poll(active);
    await f.advance(2500);
    assert.deepEqual(f.calls, [], interrupt);
    f.poll({ decisions: [question(base, 'new')] });
    assert.deepEqual(f.calls, ['Нужен ваш ответ.'], interrupt);
  }
});

test('a newly available receipt feed baselines independently of owner questions and respects project view', async () => {
  const f = fixture();
  f.observe({ now: base, decisions: [] }, 'vabes');
  f.poll({ systemEvents: [build()], decisions: [{ ...question(), key: 'other' }] }, 'vabes');
  assert.deepEqual(f.calls, []);
  f.poll({ systemEvents: [build(), check()], decisions: [question()] }, 'vabes');
  await f.advance(1000);
  assert.deepEqual(f.calls, ['Нужен ваш ответ.', 'Проверки пройдены.']);
});

test('two tabs share one playback claim and missing recordings expire without substitution', async () => {
  const storage = new Map();
  let busy = false;
  const locks = {
    async request(_name, _options, run) {
      if (busy) return run(null);
      busy = true;
      try { return run({}); } finally { busy = false; }
    },
  };
  const first = fixture({ storage, locks }), second = fixture({ storage, locks });
  first.poll(); second.poll();
  first.poll({ systemEvents: [build()] }); second.poll({ systemEvents: [build()] });
  await first.advance(1000); await second.advance(1000);
  assert.deepEqual([...first.calls, ...second.calls], ['Сборка готова.']);
  first.audio.result = 'unavailable';
  first.poll({ systemEvents: [check()] });
  await first.advance(46_000);
  first.audio.result = 'spoken';
  await first.advance(1000);
  assert.equal(first.calls.length, 1);
});

