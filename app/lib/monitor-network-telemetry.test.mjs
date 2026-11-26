import test from 'node:test';
import assert from 'node:assert/strict';
import { parseWifiSignal, createWifiSignalTelemetry } from './monitor-network-telemetry.mjs';

test('Wi-Fi parser accepts actual signal lines in English and Russian OEM output', () => {
  assert.equal(parseWifiSignal('    Signal : 68%\r\n'), 68);
  assert.equal(parseWifiSignal(Buffer.from('    Сигнал : 79%\r\n', 'utf8')), 79);
  assert.equal(parseWifiSignal(Buffer.from([0x91, 0xa8, 0xa3, 0xad, 0xa0, 0xab, 0x20, 0x3a, 0x20, 0x37, 0x33, 0x25])), 73);
  assert.equal(parseWifiSignal(new TextEncoder().encode('Signal : 35%\n')), 35);
});

test('Wi-Fi parser omits missing, disconnected, malformed, and unrelated percentages', () => {
  for (const output of ['', 'There is no wireless interface on the system.', 'State : disconnected\r\n', 'Other : 70%\r\n', 'Signal : 0%', 'Signal : 101%']) {
    assert.equal(parseWifiSignal(output), null);
  }
});

test('optional Wi-Fi telemetry only publishes a successful local reading', () => {
  let callback;
  const calls = [];
  const telemetry = createWifiSignalTelemetry({ platform: 'win32', execFile(command, args, options, done) { calls.push({ command, args, options }); callback = done; } });
  assert.equal(telemetry.snapshot(), null);
  telemetry.refresh();
  telemetry.refresh();
  assert.equal(calls.length, 1);
  assert.deepEqual(calls[0].args, ['wlan', 'show', 'interfaces']);
  assert.equal(calls[0].options.windowsHide, true);
  callback(null, Buffer.from('Signal : 71%\r\n'));
  assert.deepEqual(telemetry.snapshot(), { signalPercent: 71 });
  telemetry.refresh();
  callback(new Error('no WLAN interface'), Buffer.alloc(0));
  assert.equal(telemetry.snapshot(), null);
});

test('non-Windows hosts do not probe or publish Wi-Fi signal', () => {
  let called = false;
  const telemetry = createWifiSignalTelemetry({ platform: 'linux', execFile() { called = true; } });
  telemetry.start();
  telemetry.refresh();
  assert.equal(called, false);
  assert.equal(telemetry.snapshot(), null);
});
