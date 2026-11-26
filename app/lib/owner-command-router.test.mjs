import test from 'node:test';
import assert from 'node:assert/strict';
import {
  OWNER_COMMAND_PENDING_MS,
  parseOwnerCommand,
  resolveOwnerChatMessage,
  formatCycleStatusReply,
} from './owner-command-router.mjs';

const PROJECTS = [
  { key: 'webmoon', name: 'WebMoon' },
  { key: 'vabes', name: 'Vabes' },
];
const CYCLES = [
  { n: 8, key: 'webmoon', project: 'WebMoon', lane: 'Codex', vendor: 'codex', state: 'working', note: 'итерация 3 мин', task: { item: 'W1' }, alerts: [], lastResult: { type: 'IMPLEMENT', item: 'W1' }, logAgeMin: 4 },
  { n: 6, key: 'vabes', project: 'Vabes', lane: 'Cursor', vendor: 'cursor', state: 'idle', power: 'on', note: '', alerts: [], lastResult: null },
  { n: 17, key: 'webmoon', project: 'WebMoon', lane: 'Claude', vendor: 'claude', state: 'stopped', power: 'hold', note: 'HOLD', alerts: [{ level: 'gray', text: 'HOLD' }] },
  { n: 3, key: 'webmoon', project: 'WebMoon', lane: 'Cursor', vendor: 'cursor', state: 'pause', power: 'on', note: '', alerts: [] },
  { n: 4, key: 'webmoon', project: 'WebMoon', lane: 'Codex B', vendor: 'codex', state: 'working', power: 'on', note: '', alerts: [] },
];

test('grammar: cycle-status RU and EN, number words, mid-sentence not a command', () => {
  assert.equal(parseOwnerCommand('статус цикла 8', { cycles: CYCLES, projects: PROJECTS })?.kind, 'cycle-status');
  assert.equal(parseOwnerCommand('что делает цикл восемь', { cycles: CYCLES, projects: PROJECTS })?.cycle?.n, 8);
  assert.equal(parseOwnerCommand('status of cycle 6', { lang: 'en', cycles: CYCLES, projects: PROJECTS })?.cycle?.n, 6);
  assert.equal(parseOwnerCommand('передай архитектору: статус цикла 8', { cycles: CYCLES, projects: PROJECTS }), null);
  assert.equal(parseOwnerCommand('пожалуйста, сова, что с циклом семнадцать', { cycles: CYCLES, projects: PROJECTS })?.kind, 'cycle-status');
  assert.equal(parseOwnerCommand('цикл 8 упал, разберись почему и перезапусти', { cycles: CYCLES, projects: PROJECTS }), null);
  assert.equal(parseOwnerCommand('что с циклом 8, он завис, перезапусти и посмотри логи', { cycles: CYCLES, projects: PROJECTS }), null);
  assert.equal(parseOwnerCommand('цикл 17 — это про что', { cycles: CYCLES, projects: PROJECTS }), null);
});

test('grammar: control negatives — ordinary speech not taken for commands', () => {
  const ctx = { cycles: CYCLES, projects: PROJECTS };
  assert.equal(parseOwnerCommand('запусти три теста в vabes', ctx), null);
  assert.equal(parseOwnerCommand('запусти сборку vabes', ctx), null);
  assert.equal(parseOwnerCommand('запусти проект Vabes', ctx), null);
  assert.equal(parseOwnerCommand('run the tests for vabes', { lang: 'en', ...ctx }), null);
  assert.equal(parseOwnerCommand('start the migration for webmoon codex', { lang: 'en', ...ctx }), null);
  assert.equal(parseOwnerCommand('запусти цикл 8 и 17', ctx), null);
  assert.equal(parseOwnerCommand('запусти цикл 8, 17', ctx), null);
});

test('grammar: overview and bulk refuse', () => {
  assert.equal(parseOwnerCommand('что с циклами', { cycles: CYCLES, projects: PROJECTS })?.kind, 'cycles-overview');
  assert.equal(parseOwnerCommand('что с циклами проекта WebMoon', { cycles: CYCLES, projects: PROJECTS })?.projectFilter, 'webmoon');
  assert.equal(parseOwnerCommand('запусти все циклы', { cycles: CYCLES, projects: PROJECTS })?.kind, 'refuse-bulk');
  assert.equal(parseOwnerCommand('останови всё', { cycles: CYCLES, projects: PROJECTS })?.kind, 'refuse-bulk');
});

test('grammar: cycle-control by number and by vendor+project name', () => {
  const one = parseOwnerCommand('запусти цикл 17', { cycles: CYCLES, projects: PROJECTS });
  assert.equal(one?.kind, 'cycle-control');
  assert.equal(one?.action, 'start');
  assert.equal(one?.cycle?.n, 17);
  const stop = parseOwnerCommand('останови цикл 8', { cycles: CYCLES, projects: PROJECTS });
  assert.equal(stop?.action, 'stop');
  const named = parseOwnerCommand('запусти Codex WebMoon', { cycles: CYCLES, projects: PROJECTS });
  assert.ok(named?.candidates?.length >= 2);
  assert.equal(named?.action, 'start');
});

test('flow: confirm, cancel, expiry, replace, proceed without pending', () => {
  let t = 1_000_000;
  const now = () => { const v = t; return v; };
  const pending = new Map();
  const calls = [];
  const run = (p) => { calls.push(p); return [`${p.lane} · ${p.project}: ok`]; };
  const body = { project: 'vabes', thread: 'architect' };

  const ask = resolveOwnerChatMessage({
    text: 'запусти цикл 17', lang: 'ru', body, cycles: CYCLES, projects: PROJECTS, now, pending, runCycleControl: run,
  });
  assert.match(ask.reply, /Скажи «да»/);
  assert.equal(calls.length, 0);

  const yes = resolveOwnerChatMessage({
    text: 'да', lang: 'ru', body, cycles: CYCLES, projects: PROJECTS, now, pending, runCycleControl: run,
  });
  assert.equal(calls.length, 1);
  assert.equal(calls[0].lane, 17);
  assert.equal(calls[0].action, 'start');

  resolveOwnerChatMessage({
    text: 'запусти цикл 8', lang: 'ru', body, cycles: CYCLES, projects: PROJECTS, now, pending, runCycleControl: run,
  });
  const no = resolveOwnerChatMessage({
    text: 'нет', lang: 'ru', body, cycles: CYCLES, projects: PROJECTS, now, pending, runCycleControl: run,
  });
  assert.equal(no.reply, 'Отменено.');
  assert.equal(calls.length, 1);

  resolveOwnerChatMessage({
    text: 'запусти цикл 6', lang: 'ru', body, cycles: CYCLES, projects: PROJECTS, now, pending, runCycleControl: run,
  });
  const other = resolveOwnerChatMessage({
    text: 'что с циклами', lang: 'ru', body, cycles: CYCLES, projects: PROJECTS, now, pending, runCycleControl: run,
  });
  assert.equal(other.source, 'local');
  assert.equal(calls.length, 1);

  resolveOwnerChatMessage({
    text: 'запусти цикл 6', lang: 'ru', body, cycles: CYCLES, projects: PROJECTS, now, pending, runCycleControl: run,
  });
  t += OWNER_COMMAND_PENDING_MS + 1;
  const expired = resolveOwnerChatMessage({
    text: 'да', lang: 'ru', body, cycles: CYCLES, projects: PROJECTS, now, pending, runCycleControl: run,
  });
  assert.equal(expired.proceed, true);
  assert.equal(calls.length, 1);

  const plainYes = resolveOwnerChatMessage({
    text: 'да', lang: 'ru', body, cycles: CYCLES, projects: PROJECTS, now, pending, runCycleControl: run,
  });
  assert.equal(plainYes.proceed, true);
});

test('HOLD cycle status speakable', () => {
  const loc = formatCycleStatusReply(CYCLES[2], 'ru');
  assert.match(loc.reply, /17/);
  assert.match(loc.reply, /HOLD|hold|stopped/i);
});

test('mutation: single cycle on confirm', () => {
  const calls = [];
  const pending = new Map();
  const body = { project: 'vabes' };
  resolveOwnerChatMessage({
    text: 'запусти цикл 8', lang: 'ru', body, cycles: CYCLES, projects: PROJECTS, now: () => Date.now(), pending,
    runCycleControl: (p) => { calls.push(p); return ['ok']; },
  });
  resolveOwnerChatMessage({
    text: 'да', lang: 'ru', body, cycles: CYCLES, projects: PROJECTS, now: () => Date.now(), pending,
    runCycleControl: (p) => { calls.push(p); return ['ok']; },
  });
  assert.equal(calls.length, 1);
  assert.equal(calls[0].lane, 8);
});

test('flow: third phrase while pending proceeds without run', () => {
  const calls = [];
  const pending = new Map();
  const body = { project: 'vabes', thread: 't1' };
  resolveOwnerChatMessage({
    text: 'запусти цикл 6', lang: 'ru', body, cycles: CYCLES, projects: PROJECTS, now: () => Date.now(), pending,
    runCycleControl: (p) => { calls.push(p); return ['ok']; },
  });
  const third = resolveOwnerChatMessage({
    text: 'объясни что делает архитектор', lang: 'ru', body, cycles: CYCLES, projects: PROJECTS, now: () => Date.now(), pending,
    runCycleControl: (p) => { calls.push(p); return ['ok']; },
  });
  assert.equal(third.proceed, true);
  assert.equal(calls.length, 0);
});

test('flow: second command replaces pending target', () => {
  const calls = [];
  const pending = new Map();
  const body = { project: 'vabes', thread: 't1' };
  const run = (p) => { calls.push(p); return ['ok']; };
  resolveOwnerChatMessage({
    text: 'запусти цикл 6', lang: 'ru', body, cycles: CYCLES, projects: PROJECTS, now: () => Date.now(), pending, runCycleControl: run,
  });
  resolveOwnerChatMessage({
    text: 'запусти цикл 8', lang: 'ru', body, cycles: CYCLES, projects: PROJECTS, now: () => Date.now(), pending, runCycleControl: run,
  });
  resolveOwnerChatMessage({
    text: 'да', lang: 'ru', body, cycles: CYCLES, projects: PROJECTS, now: () => Date.now(), pending, runCycleControl: run,
  });
  assert.equal(calls.length, 1);
  assert.equal(calls[0].lane, 8);
});

test('flow: HOLD result and journal sources', () => {
  const journal = [];
  const pending = new Map();
  const body = { project: 'webmoon', thread: 't2' };
  const run = () => ['WebMoon · Codex: HOLD, guard.'];
  resolveOwnerChatMessage({
    text: 'запусти цикл 17', lang: 'ru', body, cycles: CYCLES, projects: PROJECTS, now: () => Date.now(), pending, runCycleControl: run,
  });
  const chat = resolveOwnerChatMessage({
    text: 'да', lang: 'ru', body, cycles: CYCLES, projects: PROJECTS, now: () => Date.now(), pending,
    runCycleControl: run,
    logOwnerCycleAction: (k, line) => journal.push({ k, line }),
    source: 'chat',
  });
  assert.match(chat.reply, /HOLD/);
  assert.match(journal[0].line, /via chat/);

  journal.length = 0;
  resolveOwnerChatMessage({
    text: 'останови цикл 8', lang: 'ru', body, cycles: CYCLES, projects: PROJECTS, now: () => Date.now(), pending, runCycleControl: run,
  });
  resolveOwnerChatMessage({
    text: 'да', lang: 'ru', body, cycles: CYCLES, projects: PROJECTS, now: () => Date.now(), pending,
    runCycleControl: () => ['ok'],
    logOwnerCycleAction: (k, line) => journal.push({ k, line }),
    source: 'voice',
  });
  assert.match(journal[0].line, /via voice/);
});