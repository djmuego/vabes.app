import test from 'node:test';
import assert from 'node:assert/strict';
import { diskSensorUsedPercent, diskSensorWarn, diskSensorTooltip } from './header-disk-sensor.mjs';

test('disk warning from 90% used', () => {
  const used = diskSensorUsedPercent({ totalGB: 100, freeGB: 9 });
  assert.equal(used, 91);
  assert.equal(diskSensorWarn(used), true);
  assert.equal(diskSensorWarn(89), false);
});

test('tooltip shows free GB', () => {
  const t = diskSensorTooltip({ totalGB: 200, freeGB: 14.6 }, 'ru');
  assert.match(t, /14\.6/);
  assert.match(t, /90%|91%|занято/);
});