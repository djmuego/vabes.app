import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { readHerdrAgentPane } from './herdr-agents-view.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const agents = [{ pane: 'p1', agent: 'claude', state: 'working' }];
const reply = (text) => async (endpoint, method, params) => { reply.last = [method, params]; return { type: 'pane_read', read: { text } }; };

test('agent pane: recent rows, ANSI stripped by Herdr, secrets masked, trailing blanks dropped (HERDR-CHAT-1)', async () => {
  const r = await readHerdrAgentPane({ endpoint: 'fake', pane: 'p1', agents, request: reply('> fix the board\r\nAuthorization: Bearer Fixturetoken0123456789abc\nok   \n\n\n') });
  assert.deepEqual(reply.last, ['pane.read', { pane_id: 'p1', source: 'recent', lines: 200, strip_ansi: true }]);
  assert.deepEqual(r, { ok: true, pane: 'p1', lines: ['> fix the board', 'Authorization: Bearer [SECRET]', 'ok'] });
});

test('agent pane: only listed agents are readable; Herdr down or odd replies give a Russian reason', async () => {
  let called = false;
  const spy = async () => { called = true; return {}; };
  assert.equal((await readHerdrAgentPane({ endpoint: 'fake', pane: 'shell-of-owner', agents, request: spy })).status, 404);
  assert.equal((await readHerdrAgentPane({ endpoint: 'fake', pane: undefined, agents, request: spy })).status, 404);
  assert.equal(called, false, 'a pane outside the agent list is never read');
  assert.deepEqual(await readHerdrAgentPane({ endpoint: 'fake', pane: 'p1', agents, request: async () => { throw new Error('ENOENT'); } }), { ok: false, status: 503, error: 'нет связи с Herdr' });
  assert.equal((await readHerdrAgentPane({ endpoint: 'fake', pane: 'p1', agents, request: async () => ({ type: 'error' }) })).status, 502);
});

test('monitor: the pane route needs the page token and reads only through the agent list', () => {
  const src = fs.readFileSync(path.join(here, '..', 'monitor.mjs'), 'utf8');
  const route = src.slice(src.indexOf("=== '/api/herdr/pane'"), src.indexOf("req.url.startsWith('/api/lane')"));
  assert.ok(route.indexOf('denyUnlessTokenRoute(req, res)') > 0 && route.indexOf('denyUnlessTokenRoute(req, res)') < route.indexOf('readHerdrAgentPane('));
  assert.match(route, /agents: herdr\.snapshot\(\)\.agents, mask: maskSecrets/);
});
