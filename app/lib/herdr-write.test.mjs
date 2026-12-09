import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import http from 'node:http';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import fs from 'node:fs';
import { createHerdrPrompter, HERDR_PROMPT_MAX } from './herdr-write.mjs';
import { readControlBody } from './control-body.mjs';

let seq = 0;
const endpoint = () => process.platform === 'win32'
  ? `\\\\.\\pipe\\vabes-herdr-write-test-${process.pid}-${++seq}`
  : path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'vabes-herdr-w-')), 'herdr.sock');
const tmpAudit = () => path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'vabes-herdr-audit-')), '_herdr', 'herdr-prompts.jsonl');
const readAudit = (f) => (fs.existsSync(f) ? fs.readFileSync(f, 'utf8').trim().split('\n').filter(Boolean).map((l) => JSON.parse(l)) : []);

// Fake Herdr agent in pane w1:p2. `after` = state the agent moves to once a prompt is typed.
function fakeHerdr(at, { state = 'idle', after = 'working', promptReply = null, getHang = false, panes = ['w1:p2'] } = {}) {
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
      else if (m.method === 'agent.get') out = getHang ? undefined : { id: m.id, result: { type: 'agent_info', agent: info(m.params.target) } };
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
const on = (extra = {}) => () => ({ enabled: true, stop: false, hold: false, dup: 1, ...extra });
const fast = { readbackMs: 200, pollMs: 10 };
const isSecret = (s) => /\bsk-[A-Za-z0-9_-]{20,}\b/.test(s);
const SECRET = 'use key sk-abcdefghijklmnopqrstuvwxyz123';

test('refusals before any Herdr contact: flag, binding, pane-only, STOP, HOLD, duplicate process, text checks, secret', async () => {
  const at = endpoint(); const h = await fakeHerdr(at); const auditFile = tmpAudit();
  const p = createHerdrPrompter({ endpoint: at, auditFile, isSecret, ...fast });
  const ok = { lane: lane(), text: 'Сделай обзор', guard: on() };
  const cases = [
    [{ ...ok, guard: on({ enabled: false }) }, 'disabled'],
    [{ ...ok, guard: undefined }, 'disabled'],
    [{ ...ok, lane: { n: 7, lane: 'demo' } }, 'no-binding'],
    [{ ...ok, lane: lane({ cwd: 'D:\\project\\x' }) }, 'pane-required'],
    [{ ...ok, guard: on({ stop: true }) }, 'stopped'],
    [{ ...ok, guard: on({ stop: true, hold: true }) }, 'hold'],
    [{ ...ok, guard: on({ dup: 2 }) }, 'duplicate-process'],
    [{ ...ok, text: '  \r\n ' }, 'empty'],
    [{ ...ok, text: 12 }, 'empty'],
    [{ ...ok, text: 'x'.repeat(HERDR_PROMPT_MAX + 1) }, 'too-long'],
    [{ ...ok, text: 'run \u001b[2J now' }, 'control-chars'],
    [{ ...ok, text: 'csi \u009b now' }, 'control-chars'],
    [{ ...ok, text: SECRET }, 'secret'],
    [{ ...ok, text: SECRET, guard: on({ enabled: false }) }, 'disabled'],
  ];
  try {
    for (const [args, want] of cases) {
      const r = await p.send(args);
      assert.equal(r.result, want, want); assert.equal(r.ok, false); assert.ok(r.message.length > 5);
    }
    assert.deepEqual(h.seen, [], 'nothing reaches Herdr');
    const log = readAudit(auditFile);
    assert.equal(log.length, cases.length);
    assert.ok(log.every((e) => e.phase === 'refused' && e.sent === false && e.action === 'agent.prompt' && e.lane === 7 && e.by === 'табло'));
    assert.deepEqual(log.slice(-2).map((e) => e.textSha256), [null, null], 'no hash of a secret, whatever the refusal');
    assert.doesNotMatch(fs.readFileSync(auditFile, 'utf8'), /Сделай обзор|sk-abc/);
  } finally { await h.close(); }
});

test('send: sending is journaled before agent.prompt, readback sees working, journal keeps hash and length only', async () => {
  const at = endpoint(); const auditFile = tmpAudit(); let atPrompt = null;
  const h = await fakeHerdr(at, { promptReply: (m) => { atPrompt = readAudit(auditFile); h.typed.push(m.params.text); h.state = 'working'; return { id: m.id, result: { type: 'agent_prompted', agent: {} } }; } });
  const p = createHerdrPrompter({ endpoint: at, auditFile, isSecret, ...fast });
  const text = 'Проверь тесты\nи напиши итог';
  try {
    const r = await p.send({ lane: lane(), text: '  ' + text.replace('\n', '\r\n') + ' ', by: 'evil\nname', guard: on() });
    assert.equal(r.result, 'delivered'); assert.equal(r.ok, true); assert.equal(r.pane, 'w1:p2'); assert.equal(r.agent, 'claude');
    assert.deepEqual(h.typed, [text], 'CRLF normalized, trimmed, sent once');
    assert.deepEqual(atPrompt.map((e) => e.phase), ['sending'], 'reservation is on disk before Herdr types anything');
    const methods = h.seen.map((m) => m.method);
    assert.deepEqual(methods.slice(0, 3), ['agent.list', 'agent.prompt', 'agent.get']);
    assert.ok(methods.every((m) => ['agent.list', 'agent.prompt', 'agent.get'].includes(m)), 'no other Herdr method');
    assert.deepEqual(h.seen[1].params, { target: 'w1:p2', text });
    const log = readAudit(auditFile);
    assert.deepEqual(log.map((e) => e.phase), ['sending', 'sent']);
    assert.equal(log[0].id, log[1].id);
    const sha = crypto.createHash('sha256').update(text).digest('hex');
    for (const e of log) { assert.equal(e.textSha256, sha); assert.equal(e.textChars, text.length); assert.equal(e.by, 'табло', 'actor is fixed on the server'); }
    assert.equal(log[1].result, 'delivered'); assert.equal(log[1].sent, true);
    assert.doesNotMatch(fs.readFileSync(auditFile, 'utf8'), /Проверь|evil/);
  } finally { await h.close(); }
});

test('restart between "sending" and "sent": the same text is still refused within 10 min', async () => {
  const at = endpoint(); const auditFile = tmpAudit(); let crashImage = null;
  const h = await fakeHerdr(at, { promptReply: (m) => { crashImage = fs.readFileSync(auditFile, 'utf8'); h.typed.push(m.params.text); h.state = 'working'; return { id: m.id, result: { type: 'agent_prompted', agent: {} } }; } });
  let clock = Date.parse('2026-12-07T10:00:00Z');
  try {
    assert.equal((await createHerdrPrompter({ endpoint: at, auditFile, now: () => clock, ...fast }).send({ lane: lane(), text: 'deploy docs', guard: on() })).result, 'delivered');
    // The monitor died right after typing: only what was on disk at agent.prompt survives.
    const restarted = tmpAudit(); fs.mkdirSync(path.dirname(restarted), { recursive: true }); fs.writeFileSync(restarted, crashImage);
    h.state = 'idle'; clock += 5 * 60000;
    const p2 = createHerdrPrompter({ endpoint: at, auditFile: restarted, now: () => clock, ...fast });
    assert.equal((await p2.send({ lane: lane(), text: 'deploy docs', guard: on() })).result, 'repeat');
    clock += 6 * 60000;
    assert.equal((await p2.send({ lane: lane(), text: 'deploy docs', guard: on() })).result, 'delivered', 'allowed again after 10 min');
    assert.equal(h.typed.length, 2);
  } finally { await h.close(); }
});

test('journal failures refuse to send: unreadable history, unwritable "sending" record', async () => {
  const at = endpoint(); const h = await fakeHerdr(at);
  try {
    const dirAsFile = tmpAudit(); fs.mkdirSync(dirAsFile, { recursive: true });
    const r1 = await createHerdrPrompter({ endpoint: at, auditFile: dirAsFile, ...fast }).send({ lane: lane(), text: 'go', guard: on() });
    assert.equal(r1.result, 'journal-error'); assert.match(r1.message, /не отправлен/);
    assert.deepEqual(h.seen, [], 'unreadable journal: Herdr not contacted');

    const readOnly = tmpAudit(); fs.mkdirSync(path.dirname(readOnly), { recursive: true }); fs.writeFileSync(readOnly, ''); fs.chmodSync(readOnly, 0o444);
    try {
      const r2 = await createHerdrPrompter({ endpoint: at, auditFile: readOnly, ...fast }).send({ lane: lane(), text: 'go', guard: on() });
      assert.equal(r2.result, 'journal-error'); assert.equal(r2.ok, false);
      assert.deepEqual(h.seen.map((m) => m.method), ['agent.list'], 'no agent.prompt without a reservation');
      assert.deepEqual(h.typed, []);
    } finally { fs.chmodSync(readOnly, 0o666); }
  } finally { await h.close(); }
});

test('guard is re-read right before typing: STOP or the kill switch appearing during agent.list blocks the send', async () => {
  for (const [late, want] of [[{ stop: true }, 'stopped'], [{ enabled: false }, 'disabled'], [{ dup: 2 }, 'duplicate-process']]) {
    const at = endpoint(); const h = await fakeHerdr(at); let calls = 0;
    const p = createHerdrPrompter({ endpoint: at, auditFile: tmpAudit(), ...fast });
    try {
      const r = await p.send({ lane: lane(), text: 'go', guard: () => (++calls > 1 ? on(late)() : on()()) });
      assert.equal(r.result, want, want); assert.equal(calls, 2);
      assert.deepEqual(h.seen.map((m) => m.method), ['agent.list'], want);
    } finally { await h.close(); }
  }
});

test('send: no activity after the prompt → unconfirmed, never resent; readback stops at its deadline even if Herdr hangs', async () => {
  let at = endpoint(); let h = await fakeHerdr(at, { after: 'idle' });
  try {
    const r = await createHerdrPrompter({ endpoint: at, auditFile: tmpAudit(), ...fast }).send({ lane: lane(), text: 'go', guard: on() });
    assert.equal(r.result, 'unconfirmed'); assert.equal(r.ok, true); assert.match(r.message, /проверь вкладку/);
    assert.equal(h.seen.filter((m) => m.method === 'agent.prompt').length, 1);
    assert.ok(h.seen.filter((m) => m.method === 'agent.get').length >= 5);
  } finally { await h.close(); }

  at = endpoint(); h = await fakeHerdr(at, { getHang: true });
  try {
    const t = Date.now();
    const r = await createHerdrPrompter({ endpoint: at, auditFile: tmpAudit(), readbackMs: 300, pollMs: 10 }).send({ lane: lane(), text: 'go', guard: on() });
    assert.equal(r.result, 'unconfirmed');
    assert.ok(Date.now() - t < 1500, `readback took ${Date.now() - t} ms`);
  } finally { await h.close(); }
});

test('send: done after idle counts as delivered; done before and after does not', async () => {
  const at = endpoint(); const h = await fakeHerdr(at, { after: 'done' }); const auditFile = tmpAudit();
  const p = createHerdrPrompter({ endpoint: at, auditFile, ...fast, limits: { repeatMs: 0, minGapMs: 0, perHour: 99 } });
  try {
    assert.equal((await p.send({ lane: lane(), text: 'a', guard: on() })).result, 'delivered');
    assert.equal((await p.send({ lane: lane(), text: 'b', guard: on() })).result, 'unconfirmed');
  } finally { await h.close(); }
});

test('agent state gates: working, blocked, unknown and missing pane are refused without typing', async () => {
  for (const [opts, want] of [[{ state: 'working' }, 'busy-working'], [{ state: 'blocked' }, 'blocked'], [{ state: 'weird' }, 'not-ready'], [{ panes: ['w1:p9'] }, 'absent'], [{ panes: ['w1:p2', 'w1:p2'] }, 'ambiguous']]) {
    const at = endpoint(); const h = await fakeHerdr(at, opts);
    const p = createHerdrPrompter({ endpoint: at, auditFile: tmpAudit(), ...fast });
    try {
      const r = await p.send({ lane: lane(), text: 'go', guard: on() });
      assert.equal(r.result, want, want); assert.equal(r.ok, false);
      assert.deepEqual(h.seen.map((m) => m.method), ['agent.list'], want);
    } finally { await h.close(); }
  }
});

test('Herdr errors: explicit refusal is voided (also after a restart); lost reply may have been typed; Herdr absent', async () => {
  let at = endpoint(); let h = await fakeHerdr(at, { promptReply: (m) => ({ id: m.id, error: { code: 'agent_blocked', message: 'x' } }) });
  let auditFile = tmpAudit(); let p = createHerdrPrompter({ endpoint: at, auditFile, ...fast });
  try {
    const r = await p.send({ lane: lane(), text: 'go', guard: on() });
    assert.equal(r.result, 'herdr-error'); assert.equal(r.herdrError, 'agent_blocked'); assert.match(r.message, /ответь там/);
    assert.deepEqual(readAudit(auditFile).map((e) => [e.phase, e.sent]), [['sending', undefined], ['failed', false]]);
    assert.equal((await p.send({ lane: lane(), text: 'go', guard: on() })).result, 'herdr-error', 'not blocked as a repeat');
    assert.equal((await createHerdrPrompter({ endpoint: at, auditFile, ...fast }).send({ lane: lane(), text: 'go', guard: on() })).result, 'herdr-error', 'nor after a restart');
  } finally { await h.close(); }

  at = endpoint(); h = await fakeHerdr(at, { promptReply: (m, s) => { s.destroy(); } });
  auditFile = tmpAudit(); p = createHerdrPrompter({ endpoint: at, auditFile, ...fast });
  try {
    const r = await p.send({ lane: lane(), text: 'go', guard: on() });
    assert.equal(r.result, 'herdr-error'); assert.equal(r.herdrError, 'closed'); assert.match(r.message, /мог дойти/);
    assert.deepEqual(readAudit(auditFile).map((e) => e.phase), ['sending', 'failed']);
    assert.equal(readAudit(auditFile)[1].sent, true);
    assert.equal((await p.send({ lane: lane(), text: 'go', guard: on() })).result, 'repeat', 'possibly typed text is not resent');
    assert.equal((await createHerdrPrompter({ endpoint: at, auditFile, ...fast }).send({ lane: lane(), text: 'go', guard: on() })).result, 'repeat', 'nor after a restart');
  } finally { await h.close(); }

  p = createHerdrPrompter({ endpoint: endpoint(), auditFile: tmpAudit(), ...fast });
  const r = await p.send({ lane: lane(), text: 'go', guard: on() });
  assert.equal(r.result, 'unavailable'); assert.equal(r.herdrError, 'not-running');
});

test('duplicate guard: repeat, gap, hourly limit, concurrent send, and the journal keeps them across a restart', async () => {
  const at = endpoint(); const h = await fakeHerdr(at); const auditFile = tmpAudit();
  let clock = Date.parse('2026-12-07T10:00:00Z');
  const mk = (limits) => createHerdrPrompter({ endpoint: at, auditFile, now: () => clock, ...fast, ...(limits ? { limits } : {}) });
  const p = mk();
  const send = (pp, text) => { h.state = 'idle'; return pp.send({ lane: lane(), text, guard: on() }); };
  try {
    assert.equal((await send(p, 'one')).result, 'delivered');
    clock += 5000; assert.equal((await send(p, 'two')).result, 'too-soon');
    clock += 60000; assert.equal((await send(p, 'one')).result, 'repeat');
    assert.equal((await mk().send({ lane: lane(), text: 'one', guard: on() })).result, 'repeat', 'restart reads the journal');

    const first = send(p, 'three'); const second = await p.send({ lane: lane(), text: 'four', guard: on() });
    assert.equal(second.result, 'in-flight'); assert.equal((await first).result, 'delivered');

    clock += 11 * 60000; const capped = mk({ repeatMs: 0, minGapMs: 0, perHour: 2 });
    assert.equal((await send(capped, 'five')).result, 'hourly-limit');
    assert.equal(h.typed.length, 2);
  } finally { await h.close(); }
});

test('/api/control body: 3000 chars of code pass the 16000 herdr-prompt cap and reach the pane; 3001 refused with a message; other actions keep 4000', async () => {
  const server = http.createServer(async (req, res) => { const r = await readControlBody(req); res.writeHead(r.error ? r.status : 200, { 'content-type': 'application/json' }); res.end(JSON.stringify(r)); });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const post = async (body) => { const r = await fetch(`http://127.0.0.1:${server.address().port}/api/control`, { method: 'POST', headers: { 'content-type': 'application/json' }, body }); return { status: r.status, ...(await r.json()) }; };
  const code = 'a["k"] = "C:\\\\x\\\\y";\n'.repeat(200).slice(0, HERDR_PROMPT_MAX);
  const at = endpoint(); const h = await fakeHerdr(at);
  try {
    assert.equal(code.length, 3000); assert.match(code, /\\/); assert.match(code, /"/); assert.match(code, /\n/);
    const json = JSON.stringify({ action: 'herdr-prompt', lane: 7, text: code });
    assert.ok(json.length > 4000 && json.length < 16000, `escaped body is ${json.length} chars`);
    const ok = await post(json);
    assert.equal(ok.status, 200); assert.equal(ok.body.text, code);
    const p = createHerdrPrompter({ endpoint: at, auditFile: tmpAudit(), ...fast });
    assert.equal((await p.send({ lane: lane(), text: ok.body.text, guard: on() })).result, 'delivered');
    assert.deepEqual(h.typed, [code.trim()]);

    const long = await post(JSON.stringify({ action: 'herdr-prompt', lane: 7, text: code + 'x' }));
    assert.equal(long.status, 200);
    const refused = await p.send({ lane: lane(), text: long.body.text, guard: on() });
    assert.equal(refused.result, 'too-long'); assert.match(refused.message, /3000 знаков/);

    const other = await post(JSON.stringify({ action: 'journal', text: 'x'.repeat(4001) }));
    assert.equal(other.status, 413); assert.match(other.error, /больше 4000 знаков/);
    const proto = await post(JSON.stringify({ action: 'constructor', text: 'x'.repeat(4001) }));
    assert.equal(proto.status, 413, 'prototype keys do not lift the cap');
    const huge = await post(JSON.stringify({ action: 'herdr-prompt', lane: 7, text: '"'.repeat(9000) }));
    assert.equal(huge.status, 413); assert.match(huge.error, /больше 16000 знаков/);
    assert.equal((await post('{bad')).status, 400);
  } finally { await h.close(); await new Promise((r) => server.close(r)); }
});
