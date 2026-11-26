import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { EventEmitter } from 'node:events';
import { runSpawnStream } from './spawn-stream.mjs';

function fakeChild({ autoCloseMs = 50, silent = false } = {}) {
  const ee = new EventEmitter();
  const child = Object.assign(ee, {
    pid: 9001,
    stdin: { write() {}, end() {} },
    kill() { ee.emit('close', 0, null); },
  });
  return (cmd, args, opts) => {
    const c = Object.assign(new EventEmitter(), child);
    c.stdout = new EventEmitter();
    c.stderr = new EventEmitter();
    setTimeout(() => {
      if (!silent) {
        c.stdout.emit('data', Buffer.from('ping\n'));
      }
      c.emit('close', 0, null);
    }, autoCloseMs);
    return c;
  };
}

describe('spawn stream timeouts', () => {
  it('kills silent child on inactivity', async () => {
    let killed = false;
    const spawnImpl = () => {
      const c = new EventEmitter();
      c.pid = 9002;
      c.stdin = { write() {}, end() {} };
      c.stdout = new EventEmitter();
      c.stderr = new EventEmitter();
      c.kill = () => c.emit('close', null, 'SIGTERM');
      return c;
    };
    const result = await runSpawnStream({
      command: 'x',
      args: [],
      cwd: process.cwd(),
      env: process.env,
      inactivityMs: 25,
      absoluteMs: 60_000,
      spawnImpl,
      killTree: async () => { killed = true; },
    });
    assert.equal(result.killed, 'inactivity');
    assert.equal(killed, true);
  });

  it('stays alive while events arrive', async () => {
    const result = await runSpawnStream({
      command: 'x',
      args: [],
      cwd: process.cwd(),
      env: process.env,
      inactivityMs: 80,
      absoluteMs: 5000,
      spawnImpl: fakeChild({ autoCloseMs: 20, silent: false }),
      killTree: async () => {},
    });
    assert.equal(result.killed, null);
    assert.equal(result.exitCode, 0);
  });

  it('abort signal terminates quickly', async () => {
    const ac = new AbortController();
    const spawnImpl = fakeChild({ autoCloseMs: 5000, silent: true });
    const promise = runSpawnStream({
      command: 'x',
      args: [],
      cwd: process.cwd(),
      env: process.env,
      inactivityMs: 5000,
      absoluteMs: 10_000,
      signal: ac.signal,
      spawnImpl,
      killTree: async () => {},
    });
    setTimeout(() => ac.abort(), 5);
    const result = await promise;
    assert.equal(result.killed, 'abort');
  });
});