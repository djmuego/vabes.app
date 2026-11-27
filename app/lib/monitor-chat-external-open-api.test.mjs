import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import { handleChatExternalOpenApi } from './monitor-chat-external-open-api.mjs';
import { createClaudeChatSessionBridge } from './claude-chat-session.mjs';
import { buildExternalOpen, createChatExternalOpenRegistry } from './chat-external-session.mjs';
import { createChatTerminal } from './chats-terminal.mjs';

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
  const ownerHeaders = { ...base.headers, 'x-vabes-owner-action': 'external-open' };
  const validBody = JSON.stringify({
    project: 'vabes', thread: 'architect', chatId: CHAT, mode: 'advice', target: 'copy',
  });
  assert.equal((await request(server, {
    ...base,
    headers: { ...ownerHeaders, 'x-loops-token': '' },
    body: validBody,
  })).status, 403);
  assert.equal((await request(server, {
    ...base,
    headers: {
      host: 'evil.example:7090',
      'x-loops-token': TOKEN,
      origin: 'http://127.0.0.1:7090',
      'content-type': 'application/json',
      'x-vabes-owner-action': 'external-open',
    },
    body: validBody,
  })).status, 403);
  assert.equal((await request(server, {
    ...base,
    headers: { ...ownerHeaders, origin: 'http://evil.example:7090' },
    body: validBody,
  })).status, 403);
  assert.equal((await request(server, base)).status, 403);
  const unknown = await request(server, {
    ...base,
    headers: { ...base.headers, 'x-vabes-owner-action': 'external-open' },
    body: JSON.stringify({ project: 'missing', thread: 'architect', chatId: CHAT, mode: 'advice', target: 'copy' }),
  });
  assert.equal(unknown.status, 404);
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
  const noBinding = await request(server, {
    ...base,
    headers: { ...base.headers, 'x-vabes-owner-action': 'external-open' },
    body: JSON.stringify({
      project: 'vabes', thread: 'architect', chatId: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', mode: 'advice', target: 'copy',
    }),
  });
  assert.equal(noBinding.status, 409);
  assert.equal(noBinding.body.error, 'no-binding');
  const corruptBridge = createClaudeChatSessionBridge(owlDir);
  corruptBridge.lookup = async () => ({ status: 'corrupt' });
  const corruptServer = http.createServer((req, res) => {
    void handleChatExternalOpenApi(req, res, {
      token: TOKEN,
      port: 7090,
      projects,
      owlDir,
      repoRoot,
      settings: () => ({ chat: { serviceV2: false } }),
      bridge: corruptBridge,
      externalOpen,
      resolveCli: async () => exe,
      terminal: { createShellSession: () => ({ ok: true, session: { id: 'term-x' } }) },
    });
  });
  await new Promise((r) => corruptServer.listen(0, r));
  const corrupt = await request(corruptServer, {
    ...base,
    headers: { ...base.headers, 'x-vabes-owner-action': 'external-open' },
    body: JSON.stringify({ project: 'vabes', thread: 'architect', chatId: CHAT, mode: 'advice', target: 'copy' }),
  });
  assert.equal(corrupt.status, 409);
  assert.equal(corrupt.body.error, 'binding-corrupt');
  corruptServer.close();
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
  assert.equal(terminalCreates[0][1]?.cwd, repoRoot);
  assert.equal(externalOpen.isOpen({ project: 'vabes', thread: 'architect', chatId: CHAT }), true);
  } finally {
    server?.close();
    busyServer?.close();
    fs.rmSync(owlDir, { recursive: true, force: true });
    fs.rmSync(exeDir, { recursive: true, force: true });
  }
});

test('external-open rejects open race after resolveCli await', async () => {
  const owlDir = fs.mkdtempSync(path.join(os.tmpdir(), 'vabes-ext-race-'));
  const bridge = createClaudeChatSessionBridge(owlDir);
  const identity = { project: 'vabes', thread: 'architect', chatId: CHAT };
  await bridge.run(identity, {}, async () => ({ ok: true, sessionId: SESSION, reply: 'hi' }));
  const externalOpen = createChatExternalOpenRegistry();
  const exeDir = fs.mkdtempSync(path.join(os.tmpdir(), 'vabes-cli-race-'));
  const exe = path.join(exeDir, 'claude.exe');
  fs.writeFileSync(exe, '');
  const repoRoot = path.resolve(exeDir);
  const projects = { vabes: { name: 'Vabes', dispatch: path.join(owlDir, 'dispatch') } };
  fs.mkdirSync(projects.vabes.dispatch, { recursive: true });
  const terminalCreates = [];
  let server;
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
        resolveCli: async () => {
          externalOpen.register(identity, 'race-term');
          return exe;
        },
        terminal: {
          createShellSession: (...args) => {
            terminalCreates.push(args);
            return { ok: true, session: { id: 'term-race' } };
          },
        },
      });
    });
    await new Promise((r) => server.listen(0, r));
    const resp = await request(server, {
      method: 'POST',
      path: '/api/chat/external-open',
      headers: {
        host: '127.0.0.1:7090',
        'x-loops-token': TOKEN,
        origin: 'http://127.0.0.1:7090',
        'content-type': 'application/json',
        'x-vabes-owner-action': 'external-open',
      },
      body: JSON.stringify({
        project: 'vabes', thread: 'architect', chatId: CHAT, mode: 'advice', target: 'terminal', title: 'Race',
      }),
    });
    assert.equal(resp.status, 409);
    assert.equal(resp.body.error, 'already-open-outside');
    assert.equal(terminalCreates.length, 0);
  } finally {
    server?.close();
    fs.rmSync(owlDir, { recursive: true, force: true });
    fs.rmSync(exeDir, { recursive: true, force: true });
  }
});

test('external-open terminal end releases registry and architect folder matches env', async () => {
  const owlDir = fs.mkdtempSync(path.join(os.tmpdir(), 'vabes-ext-rel-'));
  const registry = createChatExternalOpenRegistry();
  const bridge = createClaudeChatSessionBridge(owlDir, fs, { externalOpen: registry });
  const identity = { project: 'vabes', thread: 'architect', chatId: CHAT };
  await bridge.run(identity, {}, async () => ({ ok: true, sessionId: SESSION, reply: 'hi' }));
  const exeDir = fs.mkdtempSync(path.join(os.tmpdir(), 'vabes-cli-rel-'));
  const exe = path.join(exeDir, 'claude.exe');
  fs.writeFileSync(exe, '');
  const repoRoot = path.resolve(exeDir);
  const projects = { vabes: { name: 'Vabes', folder: owlDir } };
  fs.mkdirSync(path.join(owlDir, '.dispatch'), { recursive: true });
  const exitListeners = new Set();
  const pty = {
    pid: 999997,
    write() {},
    resize() {},
    onData: () => ({ dispose() {} }),
    onExit(fn) { exitListeners.add(fn); return { dispose: () => exitListeners.delete(fn) }; },
  };
  const shell = createChatTerminal({
    token: TOKEN,
    projects: () => projects,
    spawn: () => pty,
    onSessionClose: (session) => {
      if (session.externalOpenKey) registry.releaseTerminal(session.id);
    },
  });
  let server;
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
        externalOpen: registry,
        resolveCli: async () => exe,
        terminal: shell,
      });
    });
    await new Promise((r) => server.listen(0, r));
    const headers = {
      host: '127.0.0.1:7090',
      'x-loops-token': TOKEN,
      origin: 'http://127.0.0.1:7090',
      'content-type': 'application/json',
      'x-vabes-owner-action': 'external-open',
    };
    const open = await request(server, {
      method: 'POST',
      path: '/api/chat/external-open',
      headers,
      body: JSON.stringify({
        project: 'vabes', thread: 'architect', chatId: CHAT, mode: 'advice', target: 'terminal', title: 'Main',
      }),
    });
    assert.equal(open.status, 200);
    assert.equal(registry.isOpen(identity), true);
    assert.match(open.body.command, /VABES_MCP_KNOWLEDGE_ROOT=/);
    assert.equal(open.body.command.includes(repoRoot) || open.body.command.includes(repoRoot.replace(/\\/g, '/')), true);
  for (const listener of exitListeners) listener({ exitCode: 0 });
    assert.equal(registry.isOpen(identity), false);
    const ok = await bridge.run(identity, {}, async (input) => {
      assert.equal(input.claudeSessionId, SESSION);
      return { ok: true, sessionId: SESSION, reply: 'back' };
    });
    assert.equal(ok.ok, true);
  } finally {
    server?.close();
    shell.dispose();
    fs.rmSync(owlDir, { recursive: true, force: true });
    fs.rmSync(exeDir, { recursive: true, force: true });
  }
});