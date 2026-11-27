import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { once } from 'node:events';
import { mkdtempSync, realpathSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, sep } from 'node:path';
import {
  classifyAccountRuntimeError,
  createMonitorAccountRuntime,
  resetAccountRuntimeFailureLogForTests,
} from './monitor-account-runtime.mjs';

test('monitor account route retains a local account session after runtime recreation', async () => {
  const directory = mkdtempSync(join(tmpdir(), 'vabes-account-test-'));
  let runtime;
  const server = createServer((req, res) => {
    void runtime.handle(req, res).then(found => {
      if (!found && !res.headersSent) { res.statusCode = 404; res.end(); }
    }).catch(() => { res.statusCode = 500; res.end(); });
  });
  try {
    server.listen(0, '127.0.0.1');
    await once(server, 'listening');
    const baseURL = `http://127.0.0.1:${server.address().port}`;
    runtime = await createMonitorAccountRuntime({ dataDir: directory, baseURL, localPassword: true });
    assert.equal(runtime.available, true);
    const page = await fetch(baseURL + '/account/');
    assert.equal(page.status, 200);
    assert.match(await page.text(), /ЛИЧНЫЙ КАБИНЕТ/);
    const signup = await fetch(baseURL + '/api/auth/sign-up/email', {
      method: 'POST', headers: { origin: baseURL, 'content-type': 'application/json' },
      body: JSON.stringify({ name: 'Test Owner', email: 'owner@example.test', password: 'a-long-test-password-42' }),
    });
    assert.equal(signup.status, 200, await signup.text());
    const cookie = signup.headers.get('set-cookie')?.split(';')[0];
    assert.match(cookie, /session_token/);
    runtime.close();
    runtime = await createMonitorAccountRuntime({ dataDir: directory, baseURL, localPassword: true });
    assert.equal(runtime.available, true);
    const me = await fetch(baseURL + '/api/account/me', { headers: { cookie } });
    assert.equal((await me.json()).user.email, 'owner@example.test');
  } finally {
    runtime?.close();
    server.close();
    const resolved = realpathSync(directory);
    const temp = realpathSync(tmpdir());
    if (!resolved.startsWith(temp + sep)) throw new Error('test directory escaped temporary root');
    rmSync(resolved, { recursive: true, force: false });
  }
});

test('account runtime failure exposes a reason code and logs once', async () => {
  resetAccountRuntimeFailureLogForTests();
  const logs = [];
  const a = await createMonitorAccountRuntime({ dataDir: '', log: (m) => logs.push(m) });
  assert.equal(a.available, false);
  assert.equal(a.reason, 'account-init-failed');
  const b = await createMonitorAccountRuntime({ dataDir: '', log: (m) => logs.push(m) });
  assert.equal(b.reason, 'account-init-failed');
  assert.equal(logs.length, 1);
  assert.match(logs[0], /account runtime unavailable/);
  assert.equal(classifyAccountRuntimeError(new Error('StatementSync.columns is not a function')), 'node-runtime-incompatible');
});
