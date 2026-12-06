// Independent offline review. No sockets, processes, live config, or live Herdr.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import vm from 'node:vm';
import { EventEmitter } from 'node:events';

const moduleUrl = new URL('../../../app/lib/herdr-write.mjs', import.meta.url);
const adapterUrl = new URL('./herdr-adapter.mjs', moduleUrl);
const monitor = fs.readFileSync(new URL('./../monitor.mjs', moduleUrl), 'utf8');
let source = fs.readFileSync(moduleUrl, 'utf8');
const mutant = process.argv.find((s) => s.startsWith('--mutant='))?.split('=')[1];
if (mutant === 'stop') {
  const old = 's !== null && s !== undefined && s !== false';
  assert.equal(source.split(old).length, 2);
  source = source.replace(old, 'Boolean(s)');
} else if (mutant === 'reserve') {
  const lines = source.split('\n');
  const matched = lines.filter((line) => line.includes("if (!audit(") && line.includes("phase: 'reserve'"));
  assert.equal(matched.length, 1);
  source = source.replace(matched[0], '      // Mutation: omit the pre-send durable reservation.');
} else assert.equal(mutant, undefined);
source = source.replace("'./herdr-adapter.mjs'", JSON.stringify(adapterUrl.href));
const { createHerdrPrompter } = await import('data:text/javascript;base64,' + Buffer.from(source).toString('base64'));
const fixtureRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'vabes-NRHDR2-review-'));
let seq = 0;
const epoch = Date.parse('2026-12-07T02:42:00+08:00');
const lane = { n: 7, dir: 'synthetic-lane', herdr: { pane: 'review:pane' } };
const args = { lane, text: 'synthetic review task', enabled: true };
const entries = (file) => fs.existsSync(file) ? fs.readFileSync(file, 'utf8').trim().split('\n').filter(Boolean).map(JSON.parse) : [];
function fixture(options = {}) {
  const auditFile = path.join(fixtureRoot, `${++seq}.jsonl`);
  const calls = [];
  const info = (state) => ({ pane_id: lane.herdr.pane, agent: 'review-fixture', agent_status: state });
  const request = async (_endpoint, method, params, opts) => {
    calls.push(method);
    const override = await options.onRequest?.(method, params, opts, auditFile);
    if (override !== undefined) return override;
    if (method === 'agent.list') return { type: 'agent_list', agents: [info('idle')] };
    if (method === 'agent.prompt') return { type: 'agent_prompted' };
    if (method === 'agent.get') return { type: 'agent_info', agent: info('working') };
    assert.fail(`Unexpected method ${method}`);
  };
  const config = { auditFile, request, now: () => epoch, sleep: async () => {}, ...options.config };
  return { auditFile, calls, config, p: createHerdrPrompter(config) };
}

if (!process.argv.includes('--regressions')) {
  test('empty STOP refuses before transport', async () => {
    const f = fixture();
    assert.equal((await f.p.send({ ...args, stopText: '' })).result, 'stopped');
    assert.deepEqual(f.calls, []);
  });
  test('monitor maps unreadable STOP to stopped and missing STOP to absent', () => {
    const definition = monitor.match(/^const stopFileText = .*$/m)?.[0];
    assert.ok(definition);
    for (const [code, expected] of [['EACCES', ''], ['ENOENT', null]]) {
      const context = { fs: { readFileSync() { throw Object.assign(new Error('synthetic'), { code }); } }, path, lane };
      assert.equal(vm.runInNewContext(definition + '; stopFileText(lane)', context), expected);
    }
  });
  test('reservation exists before prompt, survives restart, and contains no body or actor input', async () => {
    const f = fixture({ onRequest(method, _params, _opts, file) {
      if (method === 'agent.prompt') {
        const rows = entries(file);
        assert.equal(rows.length, 1, 'pre-send reservation must exist');
        assert.equal(rows[0].phase, 'reserve');
        assert.equal(rows[0].sent, true);
      }
    } });
    assert.equal((await f.p.send({ ...args, by: 'CALLER_ACTOR' })).result, 'delivered');
    assert.equal((await createHerdrPrompter(f.config).send(args)).result, 'repeat');
    assert.doesNotMatch(fs.readFileSync(f.auditFile, 'utf8'), /CALLER_ACTOR|synthetic review task/);
  });
  test('failed reservation append refuses sending', async () => {
    const f = fixture();
    fs.mkdirSync(f.auditFile);
    assert.equal((await f.p.send(args)).result, 'journal');
    assert.deepEqual(f.calls, ['agent.list']);
  });
  test('STOP, HOLD, duplicates and write flag changed during agent.list are refused', async () => {
    for (const [key, changed, want] of [['stopText', '', 'stopped'], ['stopText', 'HOLD', 'hold'], ['dup', 2, 'duplicate-process'], ['enabled', false, 'disabled']]) {
      let current = { stopText: null, dup: 1, enabled: true }[key];
      const f = fixture({ onRequest(method) { if (method === 'agent.list') current = changed; } });
      assert.equal((await f.p.send({ ...args, [key]: () => current })).result, want);
      assert.deepEqual(f.calls, ['agent.list']);
    }
  });
  test('secret hashes remain absent on secret, disabled and STOP refusals', async () => {
    for (const extra of [{}, { enabled: false }, { stopText: '' }]) {
      const f = fixture({ config: { isSecret: () => true } });
      await f.p.send({ ...args, ...extra });
      assert.ok(entries(f.auditFile).every((row) => row.textSha256 === null));
      assert.deepEqual(f.calls, []);
    }
  });
  test('readback uses elapsed time instead of all 24 polling attempts', async () => {
    let time = 0;
    const f = fixture({ config: { mono: () => time, sleep: async (ms) => { time += ms; } },
      onRequest(method) { if (method === 'agent.get') { time += 2000; throw new Error('synthetic timeout'); } } });
    assert.equal((await f.p.send(args)).result, 'unconfirmed');
    assert.equal(f.calls.filter((method) => method === 'agent.get').length, 3);
    assert.equal(time, 6750, 'remaining deadline is not passed to agent.get');
  });
  test('monitor reads the write switch each call and fails closed on config read error', () => {
    const definition = monitor.match(/^const herdrWriteOn = .*$/m)?.[0];
    assert.ok(definition);
    let value = true;
    const context = { fs: { readFileSync: () => JSON.stringify({ herdr: { write: value } }) }, path, here: 'synthetic' };
    const read = vm.runInNewContext(definition + '; herdrWriteOn', context);
    assert.equal(read(), true); value = false; assert.equal(read(), false);
    context.fs.readFileSync = () => { throw new Error('synthetic read failure'); };
    assert.equal(read(), false);
  });
  test('control accepts escaped 3000-character text and answers 413 above the body cap', async () => {
    const begin = monitor.indexOf("      let b = '', tooBig = false;");
    const end = monitor.indexOf("\n    }", begin);
    assert.ok(begin > 0 && end > begin);
    const install = vm.runInNewContext('(function(req,res){' + monitor.slice(begin, end) + '\n})', {
      act: (body) => [body.text.length], sendJson: (res, value) => { res.value = value; },
    });
    for (const [body, status] of [[JSON.stringify({ action: 'herdr-prompt', text: '"'.repeat(3000) }), 200], ['x'.repeat(24001), 413]]) {
      const req = new EventEmitter();
      const res = { status: 200, writeHead(s) { this.status = s; }, end(value) { this.value = value; } };
      install(req, res); req.emit('data', Buffer.from(body)); await req.listeners('end')[0]();
      assert.equal(res.status, status);
      if (status === 200) assert.deepEqual(Array.from(res.value), [3000]);
    }
  });
} else {
  for (const mode of ['stop', 'disable']) {
    test(`R1: ${mode} during the final process refresh must prevent a prompt`, async () => {
      let stopped = null, enabled = true, scans = 0;
      const f = fixture();
      const result = await f.p.send({ ...args, enabled: () => enabled, stopText: () => stopped, dup: async () => {
        if (++scans === 2) { await Promise.resolve(); if (mode === 'stop') stopped = ''; else enabled = false; }
        return 1;
      } });
      assert.equal(result.result, mode === 'stop' ? 'stopped' : 'disabled', `${mode}: prompt calls=${f.calls.filter((m) => m === 'agent.prompt').length}`);
    });
  }
  test('R2: unreadable existing journal must refuse a repeat after restart', async () => {
    const f = fixture();
    assert.equal((await f.p.send(args)).result, 'delivered');
    f.calls.length = 0;
    const read = fs.readFileSync;
    const restarted = createHerdrPrompter(f.config);
    let result;
    try {
      fs.readFileSync = function(file, ...rest) {
        if (file === f.auditFile) throw Object.assign(new Error('synthetic read denied'), { code: 'EACCES' });
        return read.call(this, file, ...rest);
      };
      result = await restarted.send(args);
    } finally { fs.readFileSync = read; }
    assert.equal(result.result, 'journal', `repeat prompt calls=${f.calls.filter((m) => m === 'agent.prompt').length}`);
  });
  test('R3: failed process enumeration must not authorize with an old empty snapshot', async () => {
    const start = monitor.indexOf('function refreshProcs()');
    const end = monitor.indexOf('\nif (IS_WIN)', start);
    assert.ok(start > 0 && end > start);
    const context = { IS_WIN: true, PROCS: { loops: [] }, rawSpawn: () => { throw new Error('synthetic spawn denied'); } };
    const refresh = vm.runInNewContext(monitor.slice(start, end) + '; refreshProcs', context);
    const f = fixture();
    const result = await f.p.send({ ...args, dup: async () => { await refresh(); return context.PROCS.loops.length; } });
    assert.equal(f.calls.includes('agent.prompt'), false, `result=${result.result}; old empty snapshot accepted`);
  });
}
