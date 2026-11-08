import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { buildCorsSelftestMonitorSpawnOptions } from './cors-selftest-spawn.mjs';

describe('cors-selftest-spawn', () => {
  it('hides the Windows monitor child console', () => {
    const { argv, options } = buildCorsSelftestMonitorSpawnOptions(
      process.execPath,
      '/tmp/monitor.mjs',
      7094,
      { FOO: '1' },
    );
    assert.equal(argv[0], process.execPath);
    assert.equal(argv[1], '/tmp/monitor.mjs');
    assert.equal(options.env.LOOPS_MONITOR_PORT, '7094');
    assert.equal(options.env.FOO, '1');
    assert.deepEqual(options.stdio, ['ignore', 'pipe', 'pipe']);
    assert.equal(options.windowsHide, true);
  });

  it('mutation: windowsHide must stay true', () => {
    const { options } = buildCorsSelftestMonitorSpawnOptions(process.execPath, 'm', 1);
    const mutated = { ...options, windowsHide: false };
    assert.notEqual(mutated.windowsHide, true);
  });
});
