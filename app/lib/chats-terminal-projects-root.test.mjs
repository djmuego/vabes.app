import test from 'node:test';
import assert from 'node:assert/strict';
import { Readable } from 'node:stream';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createChatTerminal } from './chats-terminal.mjs';

function fakeSpawn(log) {
  return (cwd) => {
    log.push(cwd);
    return { pid: 4242, onData: () => ({ dispose() {} }), onExit: () => ({ dispose() {} }), write() {}, resize() {}, kill() {} };
  };
}

async function request(terminal, query, body) {
  const req = Readable.from(body ? [Buffer.from(JSON.stringify(body))] : []);
  req.method = body ? 'POST' : 'GET';
  req.url = '/api/chat-terminal?' + new URLSearchParams(query);
  req.headers = { host: '127.0.0.1:7090', origin: 'http://127.0.0.1:7090', 'x-loops-token': 'fixture' };
  let status, data;
  await terminal.handle(req, { writeHead(code) { status = code; }, end(text) { data = JSON.parse(text); } });
  return { status, data };
}

test('W196: project=all opens a shell in the projects folder, as its own session group, without cycles', async () => {
  const base = process.platform === 'win32' ? path.resolve(import.meta.dirname, '..', '..', '.tmp') : os.tmpdir();
  fs.mkdirSync(base, { recursive: true });
  const root = fs.mkdtempSync(path.join(base, 'vabes-terminal-root-'));
  const demo = path.join(root, 'demo');
  fs.mkdirSync(demo);
  const spawned = [];
  let settings = { projectsRoot: root, hidden: [] };
  const cycles = {
    list: async key => [{ id: 1, name: key, once: false, active: false }],
    open: async (key, lane, mode) => mode === 'attach' ? { ok: false, status: 409, error: 'cycle-not-active' }
      : (() => { throw new Error('must not start a cycle'); })(),
  };
  const terminal = createChatTerminal({ token: 'fixture', projects: () => ({ demo: { folder: demo } }), cycles,
    spawn: fakeSpawn(spawned), workspace: () => settings });
  try {
    const created = await request(terminal, { project: 'all' }, { action: 'create', cols: 80, rows: 24 });
    assert.equal(created.status, 201, JSON.stringify(created.data));
    assert.equal(spawned[0], fs.realpathSync(root));
    const listAll = await request(terminal, { project: 'all' });
    assert.deepEqual(listAll.data.lanes, [{ id: 1, name: 'demo', once: false, active: false, project: 'demo', projectName: 'demo' }]);
    assert.equal(listAll.data.sessions.length, 1);
    assert.equal((await request(terminal, { project: 'demo' })).data.sessions.length, 0);
    assert.equal((await request(terminal, { project: 'demo', session: created.data.session.id })).status, 404);
    assert.equal((await request(terminal, { project: 'all' }, { action: 'run-cycle', lane: 1, mode: 'once' })).status, 400);
    settings = { projectsRoot: '' };
    assert.equal((await request(terminal, { project: 'all' })).data.error, 'projects-root-unset');
    settings = { projectsRoot: path.join(root, 'missing') };
    assert.equal((await request(terminal, { project: 'all' })).data.error, 'projects-root-unavailable');
  } finally {
    terminal.dispose?.();
    fs.rmSync(root, { recursive: true, force: true });
  }
});
