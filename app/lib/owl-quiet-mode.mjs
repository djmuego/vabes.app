/** Header presence switch (W91): on | quiet | off. Does not grant permissions or start audio. */
export const OWL_PRESENCE_MODES = Object.freeze(['on', 'quiet', 'off']);

export const DEFAULT_QUIET_SCHEDULE = Object.freeze({
  enabled: true,
  startHour: 23,
  startMinute: 0,
  endHour: 8,
  endMinute: 0,
  wakeOnlyCritical: false,
});

function localMinutes(date) {
  return date.getHours() * 60 + date.getMinutes();
}

function scheduleStartMinutes(schedule) {
  return schedule.startHour * 60 + schedule.startMinute;
}

function scheduleEndMinutes(schedule) {
  return schedule.endHour * 60 + schedule.endMinute;
}

/** Normalize persisted night-quiet schedule; unknown keys dropped. */
export function migrateQuietSchedule(saved) {
  const base = DEFAULT_QUIET_SCHEDULE;
  const record = saved && typeof saved === 'object' && !Array.isArray(saved) ? saved : {};
  const hour = (value, fallback) => (Number.isInteger(value) && value >= 0 && value <= 23 ? value : fallback);
  const minute = (value, fallback) => (Number.isInteger(value) && value >= 0 && value <= 59 ? value : fallback);
  return {
    enabled: typeof record.enabled === 'boolean' ? record.enabled : base.enabled,
    startHour: hour(record.startHour, base.startHour),
    startMinute: minute(record.startMinute, base.startMinute),
    endHour: hour(record.endHour, base.endHour),
    endMinute: minute(record.endMinute, base.endMinute),
    wakeOnlyCritical: typeof record.wakeOnlyCritical === 'boolean' ? record.wakeOnlyCritical : base.wakeOnlyCritical,
  };
}

export function migratePresenceMode(value) {
  return OWL_PRESENCE_MODES.includes(value) ? value : 'on';
}

/** True when local clock is inside the configured night quiet window (default 23:00–08:00). */
export function isScheduledQuietWindow(now = new Date(), savedSchedule) {
  const schedule = migrateQuietSchedule(savedSchedule);
  if (!schedule.enabled) return false;
  const minutes = localMinutes(now);
  const start = scheduleStartMinutes(schedule);
  const end = scheduleEndMinutes(schedule);
  if (start === end) return false;
  if (start < end) return minutes >= start && minutes < end;
  return minutes >= start || minutes < end;
}

/**
 * Whether scheduled night quiet should suppress voice and sound for this event.
 * When wakeOnlyCritical is true, importance 1 (critical) may still use voice/sound.
 */
export function scheduledNightSuppressesAudio(schedule, now, eventImportance = 2) {
  if (!isScheduledQuietWindow(now, schedule)) return false;
  const { wakeOnlyCritical } = migrateQuietSchedule(schedule);
  if (!wakeOnlyCritical) return true;
  return eventImportance !== 1;
}

const DEFAULT_BASE = Object.freeze({ voice: true, text: true, thought: false, sound: true });

/**
 * Effective owl output channels after header mode and optional night schedule.
 * baseChannels typically comes from owl-settings + caller readiness; defaults are permissive.
 */
export function resolveOwlPresence({
  mode: rawMode,
  schedule: rawSchedule,
  now = new Date(),
  eventImportance = 2,
  baseChannels,
} = {}) {
  const mode = migratePresenceMode(rawMode);
  const schedule = migrateQuietSchedule(rawSchedule);
  const base = { ...DEFAULT_BASE, ...(baseChannels && typeof baseChannels === 'object' ? baseChannels : {}) };

  if (mode === 'off') {
    return Object.freeze({
      mode,
      scheduledQuiet: isScheduledQuietWindow(now, schedule),
      voice: false,
      sound: false,
      text: false,
      thought: false,
      owlBalloon: false,
      dashboardText: true,
      lifeSounds: false,
      allowFlight: false,
    });
  }

  if (mode === 'quiet') {
    return Object.freeze({
      mode,
      scheduledQuiet: isScheduledQuietWindow(now, schedule),
      voice: false,
      sound: false,
      text: base.text,
      thought: base.thought,
      owlBalloon: base.text || base.thought,
      dashboardText: true,
      lifeSounds: false,
      allowFlight: false,
    });
  }

  const nightBlocksAudio = scheduledNightSuppressesAudio(schedule, now, eventImportance);
  const voice = base.voice && !nightBlocksAudio;
  const sound = base.sound && !nightBlocksAudio;
  const lifeSounds = !nightBlocksAudio;

  return Object.freeze({
    mode,
    scheduledQuiet: isScheduledQuietWindow(now, schedule),
    voice,
    sound,
    text: base.text,
    thought: base.thought,
    owlBalloon: base.text || base.thought,
    dashboardText: true,
    lifeSounds,
    allowFlight: !isScheduledQuietWindow(now, schedule),
  });
}
