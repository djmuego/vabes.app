import test from 'node:test';
import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import { createWindowsPowerPolicy, powerFlagsForMode } from './windows-power-policy.mjs';

function fakeSpawnFactory({ monitorOffSent = true } = {}) {
  const calls = [];
  const spawn = (exe, args, opts) => {
    const child = new EventEmitter();
    child.pid = 41234;
    child.stdout = new EventEmitter();
    child.stderr = new EventEmitter();
    child.commands = [];
    child.stdin = {
      write(line) {
        const command = JSON.parse(line);
        child.commands.push(command);
        if (command.op === 'shutdown') return;
        queueMicrotask(() => child.stdout.emit('data', JSON.stringify({
          type: 'applied', id: command.id, mode: command.mode,
          monitorOffSent: command.mode === 'system-awake-display-off-now' && monitorOffSent,
        }) + '\n'));
      },
      end() {},
    };
    child.kill = () => { child.emit('exit', 0); return true; };
    calls.push({ exe, args, opts, child });
    queueMicrotask(() => child.stdout.emit('data', '{"type":"ready"}\n'));
    return child;
  };
  return { spawn, calls };
}

const options = (fake) => ({
  platform: 'win32',
  spawn: fake.spawn,
  powershellPath: 'C:\\Windows\\System32\\WindowsPowerShell\\v1.0\\powershell.exe',
});

test('strict mode mapping never uses away mode or edits system power plan', () => {
  assert.equal(powerFlagsForMode('normal') >>> 0, 0x80000000);
  assert.equal(powerFlagsForMode('system-awake') >>> 0, 0x80000001);
  assert.equal(powerFlagsForMode('system-and-display-awake') >>> 0, 0x80000003);
  assert.equal(powerFlagsForMode('system-awake-display-off-now') >>> 0, 0x80000001);
  assert.throws(() => powerFlagsForMode('system-awake; rm -rf'), /Invalid/);
});

test('normal and invalid requests do not spawn or touch the OS', async () => {
  const fake = fakeSpawnFactory();
  const controller = createWindowsPowerPolicy(options(fake));
  assert.equal((await controller.requestMode('normal')).ok, true);
  assert.equal((await controller.requestMode('delete')).error, 'invalid-mode');
  assert.equal(fake.calls.length, 0);
  assert.equal(controller.status().effectiveOsSleepUnknown, true);
  await controller.dispose();
});

test('one hidden owned helper applies serialized requests and reports only Vabes request', async () => {
  const fake = fakeSpawnFactory();
  const controller = createWindowsPowerPolicy(options(fake));
  const first = controller.requestMode('system-awake');
  const second = controller.requestMode('system-and-display-awake');
  assert.equal((await first).ok, true);
  assert.equal((await second).ok, true);
  assert.equal(fake.calls.length, 1);
  assert.equal(fake.calls[0].opts.windowsHide, true);
  assert.deepEqual(fake.calls[0].opts.stdio, ['pipe', 'pipe', 'pipe']);
  assert.equal(fake.calls[0].exe.endsWith('powershell.exe'), true);
  assert.deepEqual(fake.calls[0].child.commands.map((command) => command.mode), [
    'system-awake', 'system-and-display-awake',
  ]);
  assert.equal(controller.status().source, 'vabes-request');
  assert.equal(controller.status().confirmedMode, 'system-and-display-awake');
  await controller.dispose();
  assert.equal(fake.calls[0].child.commands.at(-1).op, 'shutdown');
});

test('fourth mode sends explicit monitor-off request and reports failure separately', async () => {
  const fake = fakeSpawnFactory({ monitorOffSent: false });
  const controller = createWindowsPowerPolicy(options(fake));
  const result = await controller.requestMode('system-awake-display-off-now');
  assert.equal(result.ok, false);
  assert.equal(result.error, 'monitor-off-failed');
  assert.equal(result.confirmedMode, 'system-awake-display-off-now');
  assert.equal(fake.calls[0].child.commands[0].mode, 'system-awake-display-off-now');
  await controller.dispose();
});

test('unsupported platform fails without spawning', async () => {
  const fake = fakeSpawnFactory();
  const controller = createWindowsPowerPolicy({ ...options(fake), platform: 'linux' });
  const result = await controller.requestMode('system-awake');
  assert.equal(result.ok, false);
  assert.equal(result.error, 'unsupported-platform');
  assert.equal(fake.calls.length, 0);
  await controller.dispose();
});
