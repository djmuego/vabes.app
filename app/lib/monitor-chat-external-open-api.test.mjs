import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import { handleChatExternalOpenApi } from './monitor-chat-external-open-api.mjs';
import { createClaudeChatSessionBridge } from './claude-chat-session.mjs';
import { createChatExternalOpenRegistry } from './chat-external-session.mjs';

const TOKEN = 'test-token';
const CHAT = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const SESSION = '11111111-1111-4111-8111-111111111111';

function request(server, opts) {
  return new Promise((resolve, reject) => {
    const req = http.request({
      host: '127.0.0.1',
      port: server.address().port,
      ...opts,
    }, (res) => {
      const chunks = [];
      res.on('data', (c) => chunks.push(c));
      res.on('end', () => resolve({ status: res.statusCode, body: JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}') }));
    });
    req.on('error', reject);
    if (opts.body) req.end(opts.body);
    else req.end();
  });
}

test('external-open route auth, binding and copy target', async () => {
  const owlDir = fs.mkdtempSync(path.join(os.tmpdir(), 'vabes-ext-api-'));
  const bridge = createClaudeChatSessionBridge(owlDir);
  await bridge.run(
    { project: 'vabes', thread: 'architect', chatId: CHAT },
    {},
    async () => ({ ok: true, sessionId: SESSION, reply: 'hi' }),
  );
  const externalOpen = createChatExternalOpenRegistry();
  const exeDir = fs.mkdtempSync(path.join(os.tmpdir(), 'vabes-cli-'));
  const exe = path.join(exeDir, 'claude.exe');
  fs.writeFileSync(exe, '');
  const repoRoot = path.resolve(exeDir);
  const projects = { vabes: { name: 'Vabes', dispatch: path.join(owlDir, 'dispatch') } };
  fs.mkdirSync(projects.vabes.dispatch, { recursive: true });
  const terminalCreates = [];
  let server;
  let busyServer;
  try {
  server = http.createServer((req, res) => {
    void handleChatExternalOpenApi(req, res, {
      token: TOKEN,
      port: 7090,
      projects,
      owlDir,
      repoRoot,
      settings: () => ({ chat: { serviceV2: false } }),
      bridge,
      externalOpen,
      resolveCli: async () => exe,
      terminal: {
        createShellSession: (...args) => {
          terminalCreates.push(args);
          return { ok: true, session: { id: 'term-1' } };
        },
      },
    });
  });
  await new Promise((r) => server.listen(0, r));
  const base = {
    headers: {
      host: '127.0.0.1:7090',
      'x-loops-token': TOKEN,
      origin: 'http://127.0.0.1:7090',
      'content-type': 'application/json',
    },
    method: 'POST',
    path: '/api/chat/external-open',
  };
  assert.equal((await request(server, base)).status, 403);
  const copy = await request(server, {
    ...base,
    headers: { ...base.headers, 'x-vabes-owner-action': 'external-open' },
    body: JSON.stringify({
      project: 'vabes', thread: 'architect', chatId: CHAT, mode: 'advice', target: 'copy',
    }),
  });
  assert.equal(copy.status, 200);
  assert.equal(copy.body.ok, true);
  assert.match(copy.body.command, /--resume/);
  assert.equal(terminalCreates.length, 0);
  const busyBridge = createClaudeChatSessionBridge(owlDir);
  busyBridge.isBusy = () => true;
  busyServer = http.createServer((req, res) => {
    void handleChatExternalOpenApi(req, res, {
      token: TOKEN,
      port: 7090,
      projects,
      owlDir,
      repoRoot,
      settings: () => ({ chat: { serviceV2: false } }),
      bridge: busyBridge,
      externalOpen,
      resolveCli: async () => exe,
      terminal: { createShellSession: () => ({ ok: true, session: { id: 'term-2' } }) },
    });
  });
  await new Promise((r) => busyServer.listen(0, r));
  const busy = await request(busyServer, {
    ...base,
    headers: { ...base.headers, 'x-vabes-owner-action': 'external-open' },
    body: JSON.stringify({ project: 'vabes', thread: 'architect', chatId: CHAT, mode: 'advice', target: 'copy' }),
  });
  assert.equal(busy.status, 409);
  assert.equal(busy.body.error, 'vabes-turn-active');
  busyServer.close();
  const term = await request(server, {
    ...base,
    headers: { ...base.headers, 'x-vabes-owner-action': 'external-open' },
    body: JSON.stringify({ project: 'vabes', thread: 'architect', chatId: CHAT, mode: 'advice', target: 'terminal', title: 'Main' }),
  });
  assert.equal(term.status, 200);
  assert.equal(term.body.terminalSessionId, 'term-1');
  assert.equal(terminalCreates.length, 1);
  assert.equal(externalOpen.isOpen({ project: 'vabes', thread: 'architect', chatId: CHAT }), true);
  } finally {
    server?.close();
    busyServer?.close();
    fs.rmSync(owlDir, { recursive: true, force: true });
    fs.rmSync(exeDir, { recursive: true, force: true });
  }
});