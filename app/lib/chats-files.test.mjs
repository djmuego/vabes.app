import test from 'node:test';
import assert from 'node:assert/strict';
import { Readable, Writable } from 'node:stream';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { handleChatFiles } from './chats-files.mjs';

test('the project file API opens nested files, downloads them and refuses to overwrite or escape', async () => {
  const fixture = await fs.mkdtemp(path.join(os.tmpdir(), 'vabes-chat-files-'));
  const project = path.join(fixture, 'repo');
  await fs.mkdir(path.join(project, 'src'), { recursive: true });
  await fs.writeFile(path.join(project, 'src', 'index.html'), '<script>unsafe()</script>');
  await fs.writeFile(path.join(project, '.env'), 'secret');
  await fs.writeFile(path.join(fixture, 'outside.txt'), 'outside');
  await fs.symlink(fixture, path.join(project, 'escape'), process.platform === 'win32' ? 'junction' : 'dir');
  async function call(query, body, headers = {}) {
    const req = Readable.from(body === undefined ? [] : [Buffer.from(body)]);
    req.method = body === undefined ? 'GET' : 'PUT';
    req.url = '/api/chat-files?' + new URLSearchParams({ project: 'demo', ...query });
    req.headers = { host: '127.0.0.1:7090', 'x-loops-token': 'test', ...headers };
    const chunks = [];
    const res = new Writable({ write(chunk, encoding, done) { chunks.push(Buffer.from(chunk)); done(); } });
    res.writeHead = (status, responseHeaders) => { res.status = status; res.headers = responseHeaders; res.headersSent = true; };
    await handleChatFiles(req, res, { token: 'test', projects: { demo: { folder: project } } });
    const text = Buffer.concat(chunks).toString('utf8');
    return { status: res.status, headers: res.headers, text,
      data: res.headers['content-type'].startsWith('application/json') ? JSON.parse(text) : null };
  }
  try {
    assert.equal((await call({}, undefined, { origin: 'https://other.test' })).status, 403);
    assert.deepEqual((await call({})).data.entries, [{ name: 'src', directory: true }]);
    const file = { path: 'src/index.html' };
    assert.equal((await call({ ...file, view: 'preview' })).data.text, '<script>unsafe()</script>');
    const download = await call({ ...file, view: 'download' });
    assert.equal(download.text, '<script>unsafe()</script>');
    assert.match(download.headers['content-disposition'], /^attachment/);
    for (const invalid of ['../outside.txt', 'escape/outside.txt', '.env', 'src/index.html:stream', 'src/.. ']) {
      assert.ok((await call({ path: invalid, view: 'preview' })).status >= 400, invalid);
    }
    assert.equal((await call({ path: 'src', name: 'новый.txt' }, 'content')).status, 201);
    assert.equal((await call({ path: 'src', name: 'новый.txt' }, 'replace')).status, 409);
    assert.equal((await call({ path: 'src/новый.txt', view: 'preview' })).data.text, 'content');
  } finally {
    if (path.dirname(fixture) === os.tmpdir() && path.basename(fixture).startsWith('vabes-chat-files-')) {
      await fs.rm(fixture, { recursive: true, force: true });
    }
  }
});

test('W196: project=all opens the projects folder from Settings, hides chosen names, refuses root uploads and escapes', async () => {
  // Windows temp lives under AppData, which «Папка проектов» refuses as a system folder.
  const base = process.platform === 'win32' ? path.resolve(import.meta.dirname, '..', '..', '.tmp') : os.tmpdir();
  await fs.mkdir(base, { recursive: true });
  const fixture = await fs.mkdtemp(path.join(base, 'vabes-chat-files-'));
  const root = path.join(fixture, 'project');
  await fs.mkdir(path.join(root, 'luna', 'src'), { recursive: true });
  await fs.mkdir(path.join(root, 'vibes.app'), { recursive: true });
  await fs.mkdir(path.join(root, 'luna', '.git'), { recursive: true });
  await fs.writeFile(path.join(root, 'luna', 'src', 'a.txt'), 'luna');
  await fs.writeFile(path.join(root, 'luna', '.env'), 'secret');
  await fs.writeFile(path.join(fixture, 'outside.txt'), 'outside');
  await fs.symlink(fixture, path.join(root, 'luna', 'escape'), process.platform === 'win32' ? 'junction' : 'dir');
  let settings = { projectsRoot: root, hidden: ['VIBES.app'] };
  async function call(query, body) {
    const req = Readable.from(body === undefined ? [] : [Buffer.from(body)]);
    req.method = body === undefined ? 'GET' : 'PUT';
    req.url = '/api/chat-files?' + new URLSearchParams({ project: 'all', ...query });
    req.headers = { host: '127.0.0.1:7090', 'x-loops-token': 'test' };
    const chunks = [];
    const res = new Writable({ write(chunk, encoding, done) { chunks.push(Buffer.from(chunk)); done(); } });
    res.writeHead = (status, responseHeaders) => { res.status = status; res.headers = responseHeaders; res.headersSent = true; };
    await handleChatFiles(req, res, { token: 'test', projects: {}, workspace: () => settings });
    const text = Buffer.concat(chunks).toString('utf8');
    return { status: res.status, data: res.headers['content-type'].startsWith('application/json') ? JSON.parse(text) : null };
  }
  try {
    assert.deepEqual((await call({})).data.entries, [{ name: 'luna', directory: true }]);
    assert.deepEqual((await call({ path: 'luna' })).data.entries.map(e => e.name), ['src']);
    assert.equal((await call({ path: 'luna/src/a.txt', view: 'preview' })).data.text, 'luna');
    for (const invalid of ['../outside.txt', 'luna/escape/outside.txt', 'luna/.env', 'luna/.git', 'vibes.app']) {
      assert.ok((await call({ path: invalid, view: 'list' })).status >= 400, invalid);
    }
    assert.equal((await call({ name: 'x.txt' }, 'root')).status, 403);
    assert.equal((await call({ path: 'luna', name: 'x.txt' }, 'ok')).status, 201);
    settings = { projectsRoot: '', hidden: [] };
    assert.equal((await call({})).data.error, 'projects-root-unset');
    settings = { projectsRoot: path.join(fixture, 'missing') };
    assert.equal((await call({})).data.error, 'projects-root-unavailable');
  } finally {
    if (path.dirname(fixture) === base && path.basename(fixture).startsWith('vabes-chat-files-')) {
      await fs.rm(fixture, { recursive: true, force: true });
    }
  }
});
