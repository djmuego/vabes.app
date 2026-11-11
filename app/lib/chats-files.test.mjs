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
