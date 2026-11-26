import test from 'node:test';
import assert from 'node:assert/strict';
import {
  architectCliFailureMessage,
  classifyCliFailure,
  maskArchitectCliSecrets,
  parseArchitectLimitRetryAt,
} from './architect-cli-errors.mjs';

test('classifier: codex usage conflict exit 2', () => {
  const stderr = "error: the argument '--sandbox <SANDBOX_MODE>' cannot be used with '--approve-for-me'";
  const r = classifyCliFailure({ channel: 'codex', exitCode: 2, stderr });
  assert.equal(r.class, 'usage');
  assert.equal(r.retryAt, null);
});

test('classifier: codex weekly limit with retry time', () => {
  const stderr = "You've hit your usage limit. Visit https://chatgpt.com/settings/usage to purchase more credits or try again at Nov 17th, 2026 6:15 AM.";
  const r = classifyCliFailure({ channel: 'codex', exitCode: 1, stderr });
  assert.equal(r.class, 'limit');
  assert.match(String(r.retryAt), /^2026-11-17T06:15:00/);
  const local = new Date(r.retryAt);
  assert.equal(local.getHours(), 6);
  assert.equal(local.getMinutes(), 15);
});

test('classifier: ENOENT → not-installed', () => {
  const r = classifyCliFailure({ spawnError: { code: 'ENOENT', message: 'spawn claude ENOENT' }, exitCode: null });
  assert.equal(r.class, 'not-installed');
});

test('classifier: timeout signal', () => {
  const r = classifyCliFailure({ signal: 'SIGTERM', exitCode: null });
  assert.equal(r.class, 'timeout');
});

test('classifier masks secrets in detail tail', () => {
  const token = 'sk-ant-api03-secret-fixture-value-abcdefghijklmnop';
  const r = classifyCliFailure({ exitCode: 1, stderr: `quota exceeded ${token}` });
  assert.match(r.detail, /\[SECRET\]/);
  assert.doesNotMatch(r.detail, /sk-ant-api03/);
});

test('classifier: echoed prompt before ERROR line does not leak into detail', () => {
  const stdout = [
    'You are the Vabes meta-architect (portfolio orchestrator).',
    'Workspace project (UI): Vabes.',
    'OWNER CONFIDENTIAL: xyzzy-owner-message-tail-must-not-appear',
    "ERROR: You've hit your usage limit. Visit https://chatgpt.com/settings/usage to purchase more credits or try again at Nov 17th, 2026 7:15 AM.",
  ].join('\n');
  const r = classifyCliFailure({ channel: 'codex', exitCode: 1, stdout });
  assert.equal(r.class, 'limit');
  assert.match(String(r.retryAt), /^2026-11-17T07:15:00/);
  assert.match(r.detail, /ERROR:.*usage limit/i);
  assert.doesNotMatch(r.detail, /meta-architect/i);
  assert.doesNotMatch(r.detail, /xyzzy-owner-message-tail/i);
  assert.ok(r.detail.length <= 300);
});

test('parseArchitectLimitRetryAt parses spec sample', () => {
  const iso = parseArchitectLimitRetryAt('try again at Nov 17th, 2026 6:15 AM.');
  assert.match(String(iso), /^2026-11-17T06:15:00/);
});

test('classifier: Claude session limit with resets time', () => {
  const fixed = new Date('2026-11-19T10:00:00+08:00').getTime();
  const text = "You've hit your session limit · resets 7:10pm (Asia/Singapore)";
  const r = classifyCliFailure({ channel: 'claude', exitCode: 1, stderr: text, nowMs: fixed });
  assert.equal(r.class, 'limit');
  assert.match(String(r.retryAt), /T19:10:00\+08:00$/);
});

test('parseArchitectLimitRetryAt: resets with damaged separator', () => {
  const fixed = new Date('2026-11-19T10:00:00+08:00').getTime();
  const iso = parseArchitectLimitRetryAt("hit your session limit\uFF65 resets 7:10pm (Asia/Singapore)", fixed);
  assert.match(String(iso), /T19:10:00\+08:00$/);
});

test('parseArchitectLimitRetryAt: resets 24-hour clock', () => {
  const fixed = new Date('2026-11-19T10:00:00+08:00').getTime();
  const iso = parseArchitectLimitRetryAt("You've hit your session limit · resets 19:10 (Asia/Singapore)", fixed);
  assert.match(String(iso), /T19:10:00\+08:00$/);
});

test('parseArchitectLimitRetryAt: rejects unreadable resets clock', () => {
  const fixed = new Date('2026-11-19T10:00:00+08:00').getTime();
  assert.equal(parseArchitectLimitRetryAt("resets not-a-time (Asia/Singapore)", fixed), null);
});

test('parseArchitectLimitRetryAt: rejects invalid 12-hour values', () => {
  const fixed = new Date('2026-11-19T10:00:00+08:00').getTime();
  assert.equal(parseArchitectLimitRetryAt("resets 25pm (Asia/Singapore)", fixed), null);
});

test('parseArchitectLimitRetryAt: past dated reset rolls to next year', () => {
  const fixed = new Date('2026-11-19T10:00:00+08:00').getTime();
  const iso = parseArchitectLimitRetryAt("resets Nov 18, 9am (Asia/Singapore)", fixed);
  assert.match(String(iso), /^2027-11-18T09:00:00\+08:00$/);
});

test('parseArchitectLimitRetryAt: IANA Europe/London summer offset', () => {
  const fixed = Date.UTC(2026, 6, 15, 12, 0);
  const iso = parseArchitectLimitRetryAt("resets 3pm (Europe/London)", fixed);
  assert.match(String(iso), /^2026-07-15T15:00:00\+01:00$/);
});

test('parseArchitectLimitRetryAt: IANA America/Los_Angeles rolls to next day when past', () => {
  const fixed = Date.UTC(2026, 0, 15, 20, 0);
  const iso = parseArchitectLimitRetryAt("resets 10am (America/Los_Angeles)", fixed);
  assert.match(String(iso), /^2026-01-16T10:00:00-08:00$/);
});

test('parseArchitectLimitRetryAt: IANA America/Los_Angeles same-day evening reset', () => {
  const fixed = Date.UTC(2026, 0, 16, 4, 0);
  const iso = parseArchitectLimitRetryAt("resets 10pm (America/Los_Angeles)", fixed);
  assert.match(String(iso), /^2026-01-15T22:00:00-08:00$/);
});

test('parseArchitectLimitRetryAt: IANA America/Los_Angeles DST offset at reset instant', () => {
  const fixed = Date.UTC(2026, 2, 7, 20, 0);
  const iso = parseArchitectLimitRetryAt("resets Mar 9, 9am (America/Los_Angeles)", fixed);
  assert.match(String(iso), /^2026-03-09T09:00:00-07:00$/);
});

test('parseArchitectLimitRetryAt: IANA America/Los_Angeles same-day 9am on spring-forward Sunday', () => {
  const fixed = Date.UTC(2026, 2, 8, 12, 0);
  const iso = parseArchitectLimitRetryAt("resets 9am (America/Los_Angeles)", fixed);
  assert.match(String(iso), /^2026-03-08T09:00:00-07:00$/);
});

test('parseArchitectLimitRetryAt: unknown IANA zone returns null without throwing', () => {
  const fixed = Date.UTC(2026, 2, 8, 12, 0);
  assert.equal(parseArchitectLimitRetryAt("resets 9am (Bogus/Zone)", fixed), null);
});

test('classifier: limit with bogus zone does not throw', () => {
  const fixed = Date.UTC(2026, 2, 8, 12, 0);
  const r = classifyCliFailure({
    channel: 'claude',
    exitCode: 1,
    stderr: "You've hit your session limit · resets 9am (Bogus/Zone)",
    nowMs: fixed,
  });
  assert.equal(r.class, 'limit');
  assert.equal(r.retryAt, null);
});

test('DEFAULT failover order is claude codex cursor', async () => {
  const { DEFAULT_FAILOVER_ORDER } = await import('./architect-provider-health.mjs');
  assert.deepEqual([...DEFAULT_FAILOVER_ORDER], ['claude', 'codex', 'cursor']);
});

test('failure messages name the cause', () => {
  const msg = architectCliFailureMessage({
    channel: 'codex',
    lang: 'ru',
    classified: { class: 'usage', retryAt: null },
  });
  assert.match(msg, /неверными параметрами/i);
  const limit = architectCliFailureMessage({
    channel: 'codex',
    lang: 'ru',
    classified: { class: 'limit', retryAt: '2026-11-17T06:15:00+07:00' },
  });
  assert.match(limit, /лимит исчерпан/i);
  assert.doesNotMatch(limit, /недельный/i);
  assert.match(limit, /журнале канала/i);
});

test('maskArchitectCliSecrets', () => {
  assert.equal(maskArchitectCliSecrets('token sk-ant-api03-abcdefghijklmnop'), 'token [SECRET]');
});