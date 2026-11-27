import test from 'node:test';
import assert from 'node:assert/strict';
import { diskHeaderSensorClass, diskSensorAlarm, diskSensorUsedPercent, diskSensorWarn, diskSensorTooltip } from './header-disk-sensor.mjs';

test('disk warning from 90% used', () => {
  const used = diskSensorUsedPercent({ totalGB: 100, freeGB: 9 });
  assert.equal(used, 91);
  assert.equal(diskSensorWarn(used), true);
  assert.equal(diskSensorWarn(89), false);
});

test('alarm class from status level or 95% used', () => {
  assert.equal(diskSensorAlarm(94), false);
  assert.equal(diskSensorAlarm(96), true);
  assert.equal(diskHeaderSensorClass(91, 'warn'), 'warn');
  assert.equal(diskHeaderSensorClass(96, 'alarm'), 'alarm');
});

test('tooltip shows free GB', () => {
  const t = diskSensorTooltip({ totalGB: 200, freeGB: 14.6 }, 'ru');
  assert.match(t, /14\.6/);
  assert.match(t, /90%|91%|занято/);
});