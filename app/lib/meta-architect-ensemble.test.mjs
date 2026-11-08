import test from 'node:test';
import assert from 'node:assert/strict';
import {
  META_ROUTE_BY_LEVEL,
  routesForMetaLevel,
  runMetaArchitectEnsemble,
  synthesizeMetaAssembly,
} from './meta-architect-ensemble.mjs';

test('routesForMetaLevel picks L trio and respects enabled subset', () => {
  assert.deepEqual(routesForMetaLevel('L'), META_ROUTE_BY_LEVEL.L);
  assert.deepEqual(routesForMetaLevel('L', ['cursor', 'claude']), ['cursor', 'claude']);
  assert.deepEqual(routesForMetaLevel('S'), ['cursor']);
});

test('synthesizeMetaAssembly merges ok lanes and lists failures', () => {
  const text = synthesizeMetaAssembly({
    lang: 'ru',
    lanes: [
      { channel: 'cursor', ok: true, reply: 'Шаг один.' },
      { channel: 'codex', ok: false, message: 'лимит' },
      { channel: 'claude', ok: true, reply: 'Риск: конфликт API.' },
    ],
  });
  assert.match(text, /Мета-сборка/);
  assert.match(text, /Шаг один/);
  assert.match(text, /лимит/);
});

test('runMetaArchitectEnsemble runs injected lanes in parallel', async () => {
  const seen = [];
  const runCli = async ({ channel, text }) => {
    seen.push(channel);
    await new Promise((r) => setTimeout(r, channel === 'codex' ? 5 : 1));
    return { ok: true, reply: `${channel}:${text}` };
  };
  const r = await runMetaArchitectEnsemble({
    text: 'иерархия',
    level: 'M',
    runCli,
  });
  assert.equal(r.ok, true);
  assert.deepEqual(r.routes, ['cursor', 'codex']);
  assert.equal(seen.length, 2);
  assert.match(r.assembly, /cursor:иерархия/);
});
