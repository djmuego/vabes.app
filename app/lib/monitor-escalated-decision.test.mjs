import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const monitorPath = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'monitor.mjs');

function escalatedSlice(source, { useReEsc = true } = {}) {
  const start = source.indexOf('function escalatedDecision');
  const end = source.indexOf('let attentionIncidents', start);
  let fn = source.slice(start, end).trim();
  if (!useReEsc) fn = fn.replace(/\+\s*reEsc\(d\.id\)/, "+ d.id");
  const reEsc = "const reEsc = (x) => x.replace(/[.*+?^${}()|[\\]\\\\]/g, '\\\\$&');";
  return `${reEsc}\n${fn}\nthis.escalatedDecision = escalatedDecision;`;
}

function installEscalated(text, opts = {}) {
  const source = fs.readFileSync(monitorPath, 'utf8');
  const ctx = { __text: text, __crypto: crypto };
  const script = `const readText = () => __text;
const answersFile = () => 'answers';
const crypto = __crypto;
${escalatedSlice(source, opts)}`;
  vm.createContext(ctx);
  vm.runInContext(script, ctx, { filename: 'monitor-escalated-decision-slice.mjs' });
  return (key, d) => ctx.escalatedDecision(key, d);
}

function markerFor(key, id, since) {
  const h = crypto.createHash('sha256').update(`${key}\0${id}\0${since}`).digest('hex').slice(0, 24);
  return `[VABES-OWNER-TIMEOUT:${h}]`;
}

function legacyLine(minute, id, extra = '') {
  return `- ${minute} · ТАБЛО: решение ${id} передано архитектору${extra}\n`;
}

const KEY = 'demo';
const SINCE = '2026-11-27T08:00:00';

test('marker present returns at from since', () => {
  const m = markerFor(KEY, 'D1', SINCE);
  const run = installEscalated(`${m}\n`);
  const out = run(KEY, { id: 'D1', since: SINCE });
  assert.equal(out?.at, Date.parse(SINCE));
});

test('marker for another since is ignored', () => {
  const other = '2026-11-26T08:00:00.000Z';
  const m = markerFor(KEY, 'D1', other);
  const run = installEscalated(`${m}\r\n`);
  assert.equal(run(KEY, { id: 'D1', since: SINCE }), null);
});

test('legacy line after since returns its timestamp', () => {
  const run = installEscalated(legacyLine('2026-11-27 08:05', 'D1'));
  const out = run(KEY, { id: 'D1', since: SINCE });
  assert.equal(out?.at, new Date('2026-11-27T08:05').getTime());
});

test('legacy line older than since minus 60s returns null', () => {
  const run = installEscalated(legacyLine('2026-11-27 07:58', 'D1'));
  assert.equal(run(KEY, { id: 'D1', since: SINCE }), null);
});

test('legacy line at since minus exactly 60s is still accepted', () => {
  const run = installEscalated(legacyLine('2026-11-27 07:59', 'D1'));
  const out = run(KEY, { id: 'D1', since: SINCE });
  assert.equal(out?.at, new Date('2026-11-27T07:59').getTime());
});

test('earlier clean legacy line but last carries marker returns null', () => {
  const text = legacyLine('2026-11-27 08:02', 'D1') + legacyLine('2026-11-27 08:05', 'D1', ' [VABES-OWNER-TIMEOUT:deadbeef]');
  const run = installEscalated(text);
  assert.equal(run(KEY, { id: 'D1', since: SINCE }), null);
});

test('earlier legacy with marker but last clean returns last timestamp', () => {
  const text = legacyLine('2026-11-27 08:02', 'D1', ' [VABES-OWNER-TIMEOUT:deadbeef]') + legacyLine('2026-11-27 08:05', 'D1');
  const run = installEscalated(text);
  assert.equal(run(KEY, { id: 'D1', since: SINCE })?.at, new Date('2026-11-27T08:05').getTime());
});

test('last legacy match carrying a timeout marker is ignored', () => {
  const run = installEscalated(legacyLine('2026-11-27 08:04', 'D1', ' [VABES-OWNER-TIMEOUT:deadbeef]'));
  assert.equal(run(KEY, { id: 'D1', since: SINCE }), null);
});

test('regex-special id matches only itself', () => {
  const text = legacyLine('2026-11-27 08:03', 'A.B') + legacyLine('2026-11-27 08:03', 'A.B+1');
  const run = installEscalated(text);
  assert.equal(run(KEY, { id: 'A.B+1', since: SINCE })?.at, new Date('2026-11-27T08:03').getTime());
  assert.equal(run(KEY, { id: 'A.BX', since: SINCE }), null);
});

test('CRLF file accepts marker with carriage return', () => {
  const m = markerFor(KEY, 'D1', SINCE);
  const run = installEscalated(`${m}\r\n`);
  assert.equal(run(KEY, { id: 'D1', since: SINCE })?.at, Date.parse(SINCE));
});

test('missing decision id returns null', () => {
  const run = installEscalated(legacyLine('2026-11-27 08:05', 'D1'));
  assert.equal(run(KEY, { since: SINCE }), null);
});

test('breakage probe: without reEsc regex id bleeds across decisions', () => {
  const text = legacyLine('2026-11-27 08:03', '1x1');
  const good = installEscalated(text);
  const bad = installEscalated(text, { useReEsc: false });
  assert.equal(good(KEY, { id: '1.1', since: SINCE }), null);
  assert.notEqual(bad(KEY, { id: '1.1', since: SINCE }), null);
});