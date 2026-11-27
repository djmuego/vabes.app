/** Disk header sensor: 90% warning and tooltip with free space (AUD-21 item 4). */

const DISK_WARN_USED_PERCENT = 90;
const DISK_ALARM_USED_PERCENT = 95;

/**
 * @param {number|null|undefined} usedPercent 0–100 used (not free)
 */
export function diskSensorUsedPercent(machineDisk) {
  if (!machineDisk || typeof machineDisk.totalGB !== 'number' || machineDisk.totalGB <= 0) return null;
  if (typeof machineDisk.freeGB !== 'number' || !Number.isFinite(machineDisk.freeGB)) return null;
  const used = 100 * (1 - machineDisk.freeGB / machineDisk.totalGB);
  return Math.max(0, Math.min(100, used));
}

export function diskSensorWarn(usedPercent) {
  return typeof usedPercent === 'number' && usedPercent >= DISK_WARN_USED_PERCENT;
}

export function diskSensorAlarm(usedPercent) {
  return typeof usedPercent === 'number' && usedPercent >= DISK_ALARM_USED_PERCENT;
}

/** @param {number|null|undefined} usedPercent @param {'ok'|'warn'|'alarm'|null|undefined} [statusLevel] */
export function diskHeaderSensorClass(usedPercent, statusLevel) {
  if (statusLevel === 'alarm' || diskSensorAlarm(usedPercent)) return 'alarm';
  if (statusLevel === 'warn' || diskSensorWarn(usedPercent)) return 'warn';
  return '';
}

/**
 * @param {{ freeGB?: number, totalGB?: number }|null|undefined} disk
 * @param {'ru'|'en'} lang
 */
export function diskSensorTooltip(disk, lang = 'ru') {
  const en = lang === 'en';
  if (!disk || typeof disk.freeGB !== 'number' || typeof disk.totalGB !== 'number') {
    return en ? 'Disk D: —' : 'Диск D: —';
  }
  const free = Math.max(0, disk.freeGB);
  const usedPct = diskSensorUsedPercent(disk);
  const freeLabel = en ? `${free.toFixed(1)} GB free on D:` : `Свободно ${free.toFixed(1)} ГБ на D:`;
  if (usedPct == null) return freeLabel;
  if (diskSensorWarn(usedPct)) {
    return en
      ? `${freeLabel} · ${Math.round(usedPct)}% used (warning from 90%)`
      : `${freeLabel} · занято ${Math.round(usedPct)}% (предупреждение с 90%)`;
  }
  return en
    ? `${freeLabel} · ${Math.round(usedPct)}% used`
    : `${freeLabel} · занято ${Math.round(usedPct)}%`;
}