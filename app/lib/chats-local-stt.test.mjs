import test from 'node:test';
import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import path from 'node:path';
import { createLocalSttSession } from './chats-local-stt.mjs';

function fakeProcess() {
  const child = new EventEmitter();
  const writes = [];
  child.stdout = new EventEmitter();
  child.stdin = {
    write(value) { writes.push(JSON.parse(value)); },
    end() { child.stdin.ended = true; },
  };
  child.kill = () => { child.killed = true; };
  return { child, writes };
}

test('local STT launcher accepts PCM16 frames and parses fragmented worker events', () => {
  const { child, writes } = fakeProcess();
  const events = [];
  let launch;
  const session = createLocalSttSession({
    pythonPath: 'python-test',
    modelPath: path.resolve('model-fixture'),
    spawnProcess: (...args) => { launch = args; return child; },
    onEvent: (event) => events.push(event),
  });
  assert.equal(launch[0], 'python-test');
  assert.equal(launch[1][0], '-u');
  assert.match(launch[1][1], /worker\.py$/);
  assert.equal(launch[1][2], '--model');
  assert.equal(launch[1][3], path.resolve('model-fixture'));
  assert.equal(launch[2].windowsHide, true);
  assert.deepEqual(session.sendPcm(new Uint8Array(320)), { ok: false, error: 'worker-not-ready' });
  child.stdout.emit('data', '{"type":"rea');
  child.stdout.emit('data', 'dy","sampleRate":16000}\n{"type":"partial","text":"вайб"}\n');
  assert.equal(session.ready, true);
  assert.equal(events[0].type, 'ready');
  assert.deepEqual(events[1], { type: 'partial', text: 'вайб' });
  const pcm = new Uint8Array([1, 2, 3, 4]);
  assert.deepEqual(session.sendPcm(pcm), { ok: true });
  assert.deepEqual(Buffer.from(writes[0].pcm, 'base64'), Buffer.from(pcm));
  assert.deepEqual(session.finish(), { ok: true });
  assert.deepEqual(writes[1], { op: 'end' });
  child.stdout.emit('data', '{"type":"final","text":"вайб что дальше"}\n');
  assert.deepEqual(events[2], { type: 'final', text: 'вайб что дальше' });
  session.dispose();
  assert.equal(child.killed, true);
});

test('local STT rejects malformed audio and stops its worker without external calls', () => {
  const { child, writes } = fakeProcess();
  const session = createLocalSttSession({
    modelPath: path.resolve('model-fixture'),
    spawnProcess: () => child,
  });
  child.stdout.emit('data', '{"type":"ready"}\n');
  assert.deepEqual(session.sendPcm(new Uint8Array([1])), { ok: false, error: 'invalid-pcm-size' });
  assert.equal(writes.length, 0);
  assert.deepEqual(session.stop(), { ok: true });
  assert.deepEqual(writes, [{ op: 'stop' }]);
  assert.equal(child.stdin.ended, true);
  assert.deepEqual(session.sendPcm(new Uint8Array([0, 0])), { ok: false, error: 'worker-not-ready' });
});
