import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const context = vm.createContext({});
vm.runInContext(fs.readFileSync(new URL('./activity-state.js', import.meta.url), 'utf8'), context);
vm.runInContext(fs.readFileSync(new URL('./theme-settings.js', import.meta.url), 'utf8'), context);
const { ThoughtWindow, identity } = context.VabesThoughtPolicy || {};
const derive = context.VabesActivity.derive;
const HOME = Object.freeze({ home: true, visible: true, connected: true });
const neutral = () => ({ lanes: [], decisions: [] });
const work = (item = 'W-1', t = 100, unit = 'IMPLEMENT') => ({ now: 1000, lanes: [{ n: 1, state: 'working', task: { unit, item, t } }], decisions: [] });
const question = (id = 'Q-1', since = '2026-11-01T00:00:00Z') => ({ lanes: [], decisions: [{ key: 'demo', id, since, kind: 'SCOPE', requiresOwner: true, what: 'Сохранить выбранный образ?' }], attentionPolicy: { mode: 'manual' } });
function clock() {
  let time = 10000;
  const window = new ThoughtWindow({ durationMs: 4000, now: () => time });
  return { window, get now() { return time; }, advance(ms) { time += ms; }, observe(snapshot, presentation = HOME) { return window.observe(derive(snapshot), snapshot, presentation); } };
}
function visible(fixture, expected) { assert.equal(fixture.window.read().visible, expected); }
function deepFreeze(value) { if (value && typeof value === 'object' && !Object.isFrozen(value)) { Object.freeze(value); for (const child of Object.values(value)) deepFreeze(child); } return value; }

test('thought policy is available without a document or browser timers', () => {
  assert.equal(typeof ThoughtWindow, 'function'); assert.equal(typeof identity, 'function');
  assert.equal(context.VabesMascotThemes, undefined);
});

test('initial known state is a quiet baseline and a later real transition opens a four-second window', () => {
  const f = clock(); visible(f, false);
  assert.equal(f.observe(work()).visible, false);
  f.advance(1500); assert.equal(f.observe(work()).visible, false);
  const result = f.observe(work('W-2'));
  assert.equal(result.visible, true); assert.equal(result.expiresAt, f.now + 4000); assert.equal(result.state.id, 'coding');
});

test('identical 1.5-second polls never extend or restart the finite window', () => {
  const f = clock(); f.observe(neutral());
  const opened = f.observe(work()); assert.equal(opened.visible, true);
  const deadline = opened.expiresAt;
  for (let i = 1; i <= 20; i++) {
    f.advance(1500);
    const snapshot = work(); snapshot.now += i * 1500;
    const result = f.observe(snapshot);
    assert.equal(result.visible, f.now < deadline, 'poll ' + i);
    if (f.now < deadline) assert.equal(result.expiresAt, deadline, 'a poll cannot renew the lease');
  }
});

test('read expires the badge exactly at its deadline without requiring another status poll', () => {
  const f = clock(); f.observe(neutral()); const opened = f.observe(work());
  f.advance(3999); visible(f, true);
  f.advance(1); visible(f, false);
  assert.equal(f.now, opened.expiresAt);
  f.advance(100000); visible(f, false);
});

test('another real event in the same activity gets its own window', () => {
  const f = clock(); f.observe(neutral()); f.observe(work('W-1', 100));
  f.advance(4500); visible(f, false);
  const next = f.observe(work('W-2', 200));
  assert.equal(next.visible, true); assert.equal(next.state.id, 'coding'); assert.equal(next.expiresAt, f.now + 4000);
  f.advance(1000); const repeatedClaim = f.observe(work('W-2', 201));
  assert.equal(repeatedClaim.visible, true); assert.equal(repeatedClaim.expiresAt, f.now + 4000, 'a new current claim timestamp is an explicit event');
});

test('leaving Home hides immediately and returning never replays the old activity', () => {
  const f = clock(); f.observe(neutral()); f.observe(work()); visible(f, true);
  f.advance(500); f.window.presentation({ home: false, visible: true }); visible(f, false);
  f.window.presentation({ home: true, visible: true }); visible(f, false);
  assert.equal(f.observe(work()).visible, false);
  assert.equal(f.observe(work('W-2')).visible, true);
});

test('observations outside Home advance the baseline without showing or replaying a badge', () => {
  const f = clock(); f.observe(work('W-1'));
  f.advance(500); assert.equal(f.observe(work('W-2'), { ...HOME, home: false }).visible, false);
  f.window.presentation({ home: true, visible: true }); visible(f, false);
  assert.equal(f.observe(work('W-2')).visible, false);
  assert.equal(f.observe(work('W-3')).visible, true);
});

test('hidden page discards a visible window and cannot replay it when shown', () => {
  const f = clock(); f.observe(neutral()); f.observe(work());
  f.window.presentation({ home: true, visible: false }); visible(f, false);
  f.advance(700); f.window.presentation({ home: true, visible: true }); visible(f, false);
  assert.equal(f.observe(work()).visible, false);
  assert.equal(f.observe(work('W-2'), { ...HOME, visible: false }).visible, false);
  f.window.presentation({ home: true, visible: true }); assert.equal(f.observe(work('W-2')).visible, false);
});

test('disconnect and reset establish a new quiet reconnect baseline', () => {
  const f = clock(); f.observe(neutral()); f.observe(work());
  f.observe(null, { ...HOME, connected: false }); visible(f, false);
  assert.equal(f.observe(work('W-2')).visible, false, 'the reconnect snapshot is not a fresh notification');
  assert.equal(f.observe(work('W-3')).visible, true);
  f.window.reset(); visible(f, false);
  assert.equal(f.observe(question()).visible, false);
  assert.equal(f.observe(question('Q-2')).visible, true);
});

test('unknown or neutral current activity removes the badge and never fabricates work', () => {
  const f = clock(); f.observe(neutral()); f.observe(work()); visible(f, true);
  const mixed = { lanes: [{ n: 1, state: 'working' }], decisions: [] };
  assert.equal(f.observe(mixed).visible, false);
  assert.equal(identity(derive(mixed), mixed), null);
  assert.equal(f.observe(work()).visible, true, 'returning from a real neutral transition is new current activity');
});

test('current-task identity ignores polling clocks, historical logs and display copy', () => {
  const a = work(), b = structuredClone(a);
  b.now = 999999; b.started = 'changed'; b.summary = { working: 1 }; b.feed = [{ t: 999999, type: 'TEST' }];
  b.lanes[0].recent = [{ t: 999999, type: 'REVIEW' }]; b.lanes[0].lastResult = { type: 'FIX' }; b.lanes[0].note = 'Different copy'; b.lanes[0].task.title = 'Translated title'; b.lanes[0].task.ru = 'Название';
  assert.equal(identity(derive(a), a), identity(derive(b), b));
  assert.notEqual(identity(derive(a), a), identity(derive(work('W-2')), work('W-2')));
  assert.notEqual(identity(derive(a), a), identity(derive(work('W-1', 101)), work('W-1', 101)));
});

test('current identity is stable when the same active lanes are reordered', () => {
  const a = work(); a.lanes.push({ n: 2, state: 'working', task: { unit: 'IMPLEMENT', item: 'W-2', t: 200 } });
  const b = structuredClone(a); b.lanes.reverse();
  assert.equal(identity(derive(a), a), identity(derive(b), b));
});

test('question identity uses the real question ID and timestamp, not its translated text', () => {
  const a = question(), b = structuredClone(a); b.now = 99999; b.decisions[0].what = 'Save this appearance?';
  assert.equal(identity(derive(a), a), identity(derive(b), b));
  assert.notEqual(identity(derive(a), a), identity(derive(question('Q-2')), question('Q-2')));
  const later = question('Q-1', '2026-11-01T01:00:00Z');
  assert.notEqual(identity(derive(a), a), identity(derive(later), later));
  const f = clock(); f.observe(neutral()); const opened = f.observe(a); f.advance(1500);
  const repeated = f.observe(b); assert.equal(repeated.expiresAt, opened.expiresAt);
});

test('badge timing never mutates or acknowledges an important plaintext question', () => {
  const snapshot = deepFreeze(question()), state = derive(snapshot), copy = JSON.stringify(snapshot);
  const f = clock(); f.observe(neutral());
  assert.equal(f.window.observe(state, snapshot, HOME).visible, true);
  f.advance(4500); visible(f, false); f.window.presentation({ home: false, visible: true }); f.window.reset();
  assert.equal(JSON.stringify(snapshot), copy); assert.equal(snapshot.decisions[0].what, 'Сохранить выбранный образ?');
  assert.equal(snapshot.decisions[0].answered, undefined); assert.equal(state.text, 'Сохранить выбранный образ?');
});
