import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import fs from 'node:fs';
import { createHerdrPrompter, HERDR_PROMPT_MAX } from './herdr-write.mjs';

let seq = 0;
const endpoint = () => process.platform === 'win32'
  ? `\\\\.\\pipe\\vabes-herdr-write-test-${process.pid}-${++seq}`
  : path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'vabes-herdr-w-')), 'herdr.sock');
const tmpAudit = () => path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'vabes-herdr-audit-')), '_herdr', 'herdr-prompts.jsonl');
const readAudit = (f) => (fs.existsSync(f) ? fs.readFileSync(f, 'utf8').trim().split('\n').filter(Boolean).map((l) => JSON.parse(l)) : []);

// Fake Herdr agent in pane w1:p2. `after` = state the agent moves to once a prompt is typed.
function fakeHerdr(at, { state = 'idle', after = 'working', promptReply = null, panes = ['w1:p2'] } = {}) {
  const h = { seen: [], state, typed: [] };
  const info = (pane) => ({ pane_id: pane, terminal_id: 't', workspace_id: 'w1', tab_id: 'w1:t1', focused: false, revision: 0, agent: 'claude', agent_status: h.state, cwd: 'D:\\project\\x' });
  const server = net.createServer((s) => {
    let buf = '';
    s.setEncoding('utf8');
    s.on('data', (d) => {
      buf += d; const i = buf.indexOf('\n'); if (i < 0) return;
      const m = JSON.parse(buf.slice(0, i)); h.seen.push(m);
      let out;
      if (m.method === 'agent.list') out = { id: m.id, result: { type: 'agent_list', agents: panes.map(info) } };
      else if (m.method === 'agent.get') out = { id: m.id, result: { type: 'agent_info', agent: info(m.params.target) } };
      else if (m.method === 'agent.prompt') {
        if (promptReply) out = promptReply(m, s);
        else { h.typed.push(m.params.text); h.state = after; out = { id: m.id, result: { type: 'agent_prompted', agent: info(m.params.target) } }; }
      } else out = { id: m.id, error: { code: 'invalid_request', message: 'unexpected' } };
      if (out !== undefined) s.end(JSON.stringify(out) + '\n');
    });
    s.on('error', () => {});
  });
  return new Promise((resolve) => server.listen(at, () => resolve(Object.assign(h, { close: () => new Promise((r) => server.close(r)) }))));
}

const lane = (herdr = { pane: 'w1:p2' }) => ({ n: 7, lane: 'demo', herdr });
const fast = { readbackMs: 200, pollMs: 10 };
const isSecret = (s) => /\bsk-[A-Za-z0-9_-]{20,}\b/.test(s);

test('refusals before any Herdr contact: flag, binding, pane-only, STOP, HOLD, duplicate process, text checks, secret', async () => {
  const at = endpoint(); const h = await fakeHerdr(at); const auditFile = tmpAudit();
  const p = createHerdrPrompter({ endpoint: at, auditFile, isSecret, ...fast });
  const ok = { lane: lane(), text: 'Сделай обзор', enabled: true };
  const cases = [
    [{ ...ok, enabled: false }, 'disabled'],
    [{ ...ok, lane: { n: 7, lane: 'demo' } }, 'no-binding'],
    [{ ...ok, lane: lane({ cwd: 'D:\\project\\x' }) }, 'pane-required'],
    [{ ...ok, stopText: 'stop (табло 2026-12-07)' }, 'stopped'],
    [{ ...ok, stopText: 'HOLD AUTO-STOP (табло, повтор за 2 ч): ...' }, 'hold'],
    [{ ...ok, dup: 2 }, 'duplicate-process'],
    [{ ...ok, text: '  \r\n ' }, 'empty'],
    [{ ...ok, text: 12 }, 'empty'],
    [{ ...ok, text: 'x'.repeat(HERDR_PROMPT_MAX + 1) }, 'too-long'],
    [{ ...ok, text: 'run \u001b[2J now' }, 'control-chars'],
    [{ ...ok, text: 'csi \u009b now' }, 'control-chars'],
    [{ ...ok, text: 'use key sk-abcdefghijklmnopqrstuvwxyz123' }, 'secret'],
  ];
  try {
    for (const [args, want] of cases) {
      const r = await p.send(args);
      assert.equal(r.result, want, want); assert.equal(r.ok, false); assert.ok(r.message.length > 5);
    }
    assert.deepEqual(h.seen, [], 'nothing reaches Herdr');
    const log = readAudit(auditFile);
    assert.equal(log.length, cases.length);
    assert.ok(log.every((e) => e.sent === false && e.action === 'agent.prompt' && e.lane === 7));
    assert.equal(log.find((e) => e.result === 'secret').textSha256, null, 'no hash of a secret');
    assert.doesNotMatch(fs.readFileSync(auditFile, 'utf8'), /Сделай обзор|sk-abc/);
  } finally { await h.close(); }
});

test('send: idle agent gets the prompt, readback sees working, journal keeps hash and length only', async () => {
  const at = endpoint(); const h = await fakeHerdr(at); const auditFile = tmpAudit();
  const p = createHerdrPrompter({ endpoint: at, auditFile, isSecret, ...fast });
  const text = 'Проверь тесты\nи напиши итог';
  try {
    const r = await p.send({ lane: lane(), text: '  ' + text.replace('\n', '\r\n') + ' ', by: 'табло', enabled: true });
    assert.equal(r.result, 'delivered'); assert.equal(r.ok, true); assert.equal(r.pane, 'w1:p2'); assert.equal(r.agent, 'claude');
    assert.deepEqual(h.typed, [text], 'CRLF normalized, trimmed, sent once');
    const methods = h.seen.map((m) => m.method);
    assert.deepEqual(methods.slice(0, 3), ['agent.list', 'agent.prompt', 'agent.get']);
    assert.ok(methods.every((m) => ['agent.list', 'agent.prompt', 'agent.get'].includes(m)), 'no other Herdr method');
    assert.deepEqual(h.seen[1].params, { target: 'w1:p2', text });
    const e = readAudit(auditFile).find((x) => x.phase === 'result');
    assert.equal(e.result, 'delivered'); assert.equal(e.sent, true); assert.equal(e.by, 'табло');
    assert.equal(e.textSha256, crypto.createHash('sha256').update(text).digest('hex')); assert.equal(e.textChars, text.length);
    assert.doesNotMatch(fs.readFileSync(auditFile, 'utf8'), /Проверь/);
  } finally { await h.close(); }
});

test('send: no activity after the prompt → unconfirmed, never resent', async () => {
  const at = endpoint(); const h = await fakeHerdr(at, { after: 'idle' }); const auditFile = tmpAudit();
  const p = createHerdrPrompter({ endpoint: at, auditFile, ...fast });
  try {
    const r = await p.send({ lane: lane(), text: 'go', enabled: true });
    assert.equal(r.result, 'unconfirmed'); assert.equal(r.ok, true); assert.match(r.message, /проверь вкладку/);
    assert.equal(h.seen.filter((m) => m.method === 'agent.prompt').length, 1);
    assert.ok(h.seen.filter((m) => m.method === 'agent.get').length >= 5);
  } finally { await h.close(); }
});

test('send: done after idle counts as delivered; done before and after does not', async () => {
  const at = endpoint(); const h = await fakeHerdr(at, { after: 'done' }); const auditFile = tmpAudit();
  const p = createHerdrPrompter({ endpoint: at, auditFile, ...fast, limits: { repeatMs: 0, minGapMs: 0, perHour: 99 } });
  try {
    assert.equal((await p.send({ lane: lane(), text: 'a', enabled: true })).result, 'delivered');
    assert.equal((await p.send({ lane: lane(), text: 'b', enabled: true })).result, 'unconfirmed');
  } finally { await h.close(); }
});

test('agent state gates: working, blocked, unknown and missing pane are refused without typing', async () => {
  for (const [opts, want] of [[{ state: 'working' }, 'busy-working'], [{ state: 'blocked' }, 'blocked'], [{ state: 'weird' }, 'not-ready'], [{ panes: ['w1:p9'] }, 'absent'], [{ panes: ['w1:p2', 'w1:p2'] }, 'ambiguous']]) {
    const at = endpoint(); const h = await fakeHerdr(at, opts);
    const p = createHerdrPrompter({ endpoint: at, auditFile: tmpAudit(), ...fast });
    try {
      const r = await p.send({ lane: lane(), text: 'go', enabled: true });
      assert.equal(r.result, want, want); assert.equal(r.ok, false);
      assert.deepEqual(h.seen.map((m) => m.method), ['agent.list'], want);
    } finally { await h.close(); }
  }
});

test('Herdr errors: explicit refusal is not counted as sent; lost reply may have been typed; Herdr absent', async () => {
  let at = endpoint(); let h = await fakeHerdr(at, { promptReply: (m) => ({ id: m.id, error: { code: 'agent_blocked', message: 'x' } }) });
  let p = createHerdrPrompter({ endpoint: at, auditFile: tmpAudit(), ...fast });
  try {
    const r = await p.send({ lane: lane(), text: 'go', enabled: true });
    assert.equal(r.result, 'herdr-error'); assert.equal(r.herdrError, 'agent_blocked'); assert.match(r.message, /ответь там/);
    assert.equal((await p.send({ lane: lane(), text: 'go', enabled: true })).result, 'herdr-error', 'not blocked as a repeat');
  } finally { await h.close(); }

  at = endpoint(); h = await fakeHerdr(at, { promptReply: (m, s) => { s.destroy(); } });
  const auditFile = tmpAudit(); p = createHerdrPrompter({ endpoint: at, auditFile, ...fast });
  try {
    const r = await p.send({ lane: lane(), text: 'go', enabled: true });
    assert.equal(r.result, 'herdr-error'); assert.equal(r.herdrError, 'closed'); assert.match(r.message, /мог дойти/);
    assert.equal(readAudit(auditFile)[0].sent, true);
    assert.equal((await p.send({ lane: lane(), text: 'go', enabled: true })).result, 'repeat', 'possibly typed text is not resent');
  } finally { await h.close(); }

  p = createHerdrPrompter({ endpoint: endpoint(), auditFile: tmpAudit(), ...fast });
  const r = await p.send({ lane: lane(), text: 'go', enabled: true });
  assert.equal(r.result, 'unavailable'); assert.equal(r.herdrError, 'not-running');
});

test('STOP is by existence: an empty STOP file refuses, also through a function; nothing reaches Herdr', async () => {
  const at = endpoint(); const h = await fakeHerdr(at); const auditFile = tmpAudit();
  const p = createHerdrPrompter({ endpoint: at, auditFile, ...fast });
  try {
    assert.equal((await p.send({ lane: lane(), text: 'go', enabled: true, stopText: '' })).result, 'stopped');
    assert.equal((await p.send({ lane: lane(), text: 'go', enabled: true, stopText: () => '' })).result, 'stopped');
    assert.equal((await p.send({ lane: lane(), text: 'go', enabled: true, stopText: async () => 'HOLD x' })).result, 'hold');
    assert.deepEqual(h.seen, []);
  } finally { await h.close(); }
});

test('guards are re-read right before agent.prompt: STOP, duplicate process and the kill switch appearing during agent.list', async () => {
  for (const [late, want] of [[{ stopText: (n) => (n > 1 ? '' : null) }, 'stopped'], [{ dup: (n) => (n > 1 ? 2 : 1) }, 'duplicate-process'], [{ enabled: (n) => n <= 2 }, 'disabled']]) {
    const at = endpoint(); const h = await fakeHerdr(at);
    const p = createHerdrPrompter({ endpoint: at, auditFile: tmpAudit(), ...fast });
    const calls = { stopText: 0, dup: 0, enabled: 0 }; const a = { lane: lane(), text: 'go', enabled: true };
    for (const [k, f] of Object.entries(late)) a[k] = () => f(++calls[k]);
    try {
      assert.equal((await p.send(a)).result, want, want);
      assert.deepEqual(h.seen.map((m) => m.method), ['agent.list'], want);
    } finally { await h.close(); }
  }
});

test('journal: reserve line exists before agent.prompt is answered; unwritable journal refuses; reserve survives a crash', async () => {
  const auditFile = tmpAudit(); let during = null;
  const at = endpoint(); const h = await fakeHerdr(at, { promptReply: (m, s) => { during = readAudit(auditFile); s.destroy(); } });
  const p = createHerdrPrompter({ endpoint: at, auditFile, ...fast });
  try {
    await p.send({ lane: lane(), text: 'go', enabled: true });
    assert.equal(during.length, 1); assert.equal(during[0].phase, 'reserve'); assert.equal(during[0].sent, true);
    assert.equal((await createHerdrPrompter({ endpoint: at, auditFile, ...fast }).send({ lane: lane(), text: 'go', enabled: true })).result, 'repeat');
  } finally { await h.close(); }

  const at2 = endpoint(); const h2 = await fakeHerdr(at2);
  const blocker = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'vabes-herdr-blk-')), 'file'); fs.writeFileSync(blocker, 'x');
  try {
    const r = await createHerdrPrompter({ endpoint: at2, auditFile: path.join(blocker, 'j.jsonl'), ...fast }).send({ lane: lane(), text: 'go', enabled: true });
    assert.equal(r.result, 'journal'); assert.equal(r.ok, false); assert.deepEqual(h2.typed, []);
  } finally { await h2.close(); }

  // an explicit Herdr refusal voids its reserve, also after a restart
  const at3 = endpoint(); const h3 = await fakeHerdr(at3, { promptReply: (m) => ({ id: m.id, error: { code: 'agent_blocked', message: 'x' } }) }); const f3 = tmpAudit();
  try {
    await createHerdrPrompter({ endpoint: at3, auditFile: f3, ...fast }).send({ lane: lane(), text: 'go', enabled: true });
    assert.equal((await createHerdrPrompter({ endpoint: at3, auditFile: f3, ...fast }).send({ lane: lane(), text: 'go', enabled: true })).result, 'herdr-error');
  } finally { await h3.close(); }
});

test('journal never takes the caller-supplied actor and never hashes refused text', async () => {
  const at = endpoint(); const h = await fakeHerdr(at); const auditFile = tmpAudit();
  const p = createHerdrPrompter({ endpoint: at, auditFile, isSecret, ...fast });
  try {
    await p.send({ lane: lane(), text: 'Сделай обзор', by: 'Сделай обзор sk-abcdefghijklmnopqrstuvwxyz123', enabled: false });
    await p.send({ lane: lane(), text: 'Сделай обзор', by: 'Сделай обзор', enabled: true });
    const raw = fs.readFileSync(auditFile, 'utf8');
    assert.doesNotMatch(raw, /Сделай|sk-abc/);
    const log = readAudit(auditFile);
    assert.equal(log[0].textSha256, null, 'disabled refusal carries no hash');
    assert.ok(log.every((e) => e.by === 'табло'));
  } finally { await h.close(); }
});

test('readback is bounded by wall-clock time, not only by iteration count', async () => {
  const at = endpoint(); const h = await fakeHerdr(at, { after: 'idle' });
  let t = 0; const p = createHerdrPrompter({ endpoint: at, auditFile: tmpAudit(), mono: () => (t += 100), readbackMs: 1000, pollMs: 10, sleep: async () => {} });
  try {
    assert.equal((await p.send({ lane: lane(), text: 'go', enabled: true })).result, 'unconfirmed');
    const gets = h.seen.filter((m) => m.method === 'agent.get').length;
    assert.ok(gets >= 1 && gets <= 10, `gets=${gets}`);
  } finally { await h.close(); }
});

test('duplicate guard: repeat, gap, hourly limit, concurrent send, and the journal keeps them across a restart', async () => {
  const at = endpoint(); const h = await fakeHerdr(at); const auditFile = tmpAudit();
  let clock = Date.parse('2026-12-07T10:00:00Z');
  const mk = (limits) => createHerdrPrompter({ endpoint: at, auditFile, now: () => clock, ...fast, ...(limits ? { limits } : {}) });
  const p = mk();
  const send = (pp, text) => { h.state = 'idle'; return pp.send({ lane: lane(), text, enabled: true }); };
  try {
    assert.equal((await send(p, 'one')).result, 'delivered');
    clock += 5000; assert.equal((await send(p, 'two')).result, 'too-soon');
    clock += 60000; assert.equal((await send(p, 'one')).result, 'repeat');
    assert.equal((await mk().send({ lane: lane(), text: 'one', enabled: true })).result, 'repeat', 'restart reads the journal');

    const first = send(p, 'three'); const second = await p.send({ lane: lane(), text: 'four', enabled: true });
    assert.equal(second.result, 'in-flight'); assert.equal((await first).result, 'delivered');

    clock += 11 * 60000; const capped = mk({ repeatMs: 0, minGapMs: 0, perHour: 2 });
    assert.equal((await send(capped, 'five')).result, 'hourly-limit');
    assert.equal(h.typed.length, 2);
  } finally { await h.close(); }
});
