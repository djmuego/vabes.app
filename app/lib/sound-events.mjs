/** W145 SND-1: board/system event → sound class with merge, gaps, quiet hours, project filter, ring log. */

export const SOUND_CLASSES = Object.freeze(['done', 'wrong', 'you', 'alarm']);

export const DEFAULT_SOUND_SETTINGS = Object.freeze({
  selectedProjects: null,
  quietHours: Object.freeze({
    enabled: true,
    startHour: 23,
    startMinute: 0,
    endHour: 8,
    endMinute: 0,
    fullSilence: false,
  }),
  muted: false,
});

const MERGE_MS = 15_000;
const DONE_GAP_MS = 30_000;
const WRONG_GAP_MS = 60_000;
const BLOCKED_STOP_MS = 30 * 60_000;
const RING_MAX = 20;

const SILENT_LINE =
  /\b(ENV\s+busy|MEMORY[- ]?HOLD|MEMHOLD|provider[- ]limit|limit[- ]wait|RESOURCE\s+WAIT|PLAN-NEEDED|parked|duplicate\s+claim)\b/i;
const IDLE_OR_CAP = /\b(\bIDLE\b|daily\s+cap|provider\s+quota|limit\s+signal)\b/i;
const MANUAL_HOLD = /\b(manual\s+stop|MEMHOLD|(?<!AUTO-)HOLD\b|STOP\s+file|owner-quota)\b/i;

function localMinutes(date) {
  return date.getHours() * 60 + date.getMinutes();
}

function inQuietHours(nowMs, schedule) {
  const q = schedule ?? DEFAULT_SOUND_SETTINGS.quietHours;
  if (!q.enabled) return false;
  const date = nowMs instanceof Date ? nowMs : new Date(Number(nowMs));
  const minutes = localMinutes(date);
  const start = q.startHour * 60 + (q.startMinute ?? 0);
  const end = q.endHour * 60 + (q.endMinute ?? 0);
  if (start === end) return false;
  if (start < end) return minutes >= start && minutes < end;
  return minutes >= start || minutes < end;
}

function quietHoursAllowClass(nowMs, settings) {
  if (!inQuietHours(nowMs, settings.quietHours)) return true;
  if (settings.quietHours.fullSilence) return false;
  return false;
}

function quietHoursAllowImportantOnly(nowMs, settings) {
  if (!inQuietHours(nowMs, settings.quietHours)) return true;
  if (settings.quietHours.fullSilence) return false;
  return true;
}

/** @param {unknown} raw */
export function normalizeSoundSettings(raw) {
  const base = DEFAULT_SOUND_SETTINGS;
  const r = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
  const q = r.quietHours && typeof r.quietHours === 'object' ? r.quietHours : {};
  const hour = (v, fb) => (Number.isInteger(v) && v >= 0 && v <= 23 ? v : fb);
  const minute = (v, fb) => (Number.isInteger(v) && v >= 0 && v <= 59 ? v : fb);
  let selectedProjects = null;
  if (Array.isArray(r.selectedProjects)) {
    selectedProjects = r.selectedProjects.map((p) => String(p).trim().toLowerCase()).filter(Boolean);
    if (selectedProjects.length === 0) selectedProjects = null;
  }
  return {
    selectedProjects,
    quietHours: {
      enabled: typeof q.enabled === 'boolean' ? q.enabled : base.quietHours.enabled,
      startHour: hour(q.startHour, base.quietHours.startHour),
      startMinute: minute(q.startMinute, base.quietHours.startMinute),
      endHour: hour(q.endHour, base.quietHours.endHour),
      endMinute: minute(q.endMinute, base.quietHours.endMinute),
      fullSilence: typeof q.fullSilence === 'boolean' ? q.fullSilence : base.quietHours.fullSilence,
    },
    muted: Boolean(r.muted),
  };
}

function projectAllowed(settings, project) {
  if (!settings.selectedProjects) return true;
  const p = String(project ?? '').trim().toLowerCase();
  if (!p) return false;
  return settings.selectedProjects.includes(p);
}

function lineOf(event) {
  if (event?.line != null) return String(event.line);
  if (event?.text != null) return String(event.text);
  return '';
}

function extractUnit(event) {
  if (event?.unit) return String(event.unit);
  const line = lineOf(event);
  const claim = line.match(/\bCLAIM\s+\w+\s+([A-Z0-9-]+)/i);
  if (claim) return claim[1].toUpperCase();
  const review = line.match(/\bREVIEW\s+([A-Z0-9-]+)/i);
  if (review) return review[1].toUpperCase();
  return 'unknown';
}

function extractLaneKey(event) {
  const lane = event?.lane ?? event?.laneId;
  if (lane != null && lane !== '') return String(lane);
  const line = lineOf(event);
  const m = line.match(/cycle\s+#(\d+)/i) || line.match(/lane\s+#?(\d+)/i);
  return m ? m[1] : '0';
}

function wrongLaneUnitKey(event) {
  return `${extractLaneKey(event)}::${extractUnit(event)}`;
}

/**
 * Raw class from event text/type (no BLOCKED streak, no resource silence beyond line match).
 * @returns {'done'|'wrong'|'you'|'alarm'|'blocked'|null}
 */
export function classifySoundEvent(event) {
  const kind = String(event?.kind ?? event?.type ?? 'board').toLowerCase();
  const line = lineOf(event);

  if (kind === 'system') {
    if (event?.alarm === 'disk' || event?.diskFreeGb != null && Number(event.diskFreeGb) < 12) return 'alarm';
    if (event?.alarm === 'board-down' || event?.boardDownMinutes != null) return 'alarm';
    if (event?.allLanesStopped === true) return 'alarm';
  }

  if (line) {
    if (SILENT_LINE.test(line) || IDLE_OR_CAP.test(line) || MANUAL_HOLD.test(line)) return null;
    if (/\bBLOCKED\b/i.test(line) && !/\bBLOCKED-SIGNAL\b/i.test(line)) return 'blocked';
    if (/\bAUTO-STOP\b/i.test(line) || /\bguard\s+stopped\b/i.test(line)) return 'wrong';
    if (/\bVERDICT:\s*NO-GO\b/i.test(line) || /\bNO-GO\b/i.test(line)) return 'wrong';
    if (/\bVERDICT:\s*GO(-SEC)?\b/i.test(line) || /\bSCOPED GO\b/i.test(line)) return 'done';
    if (/\bARCHITECT REVIEW\b/i.test(line) && /\bNO-GO\b/i.test(line)) return 'wrong';
    if (/\bARCHITECT REVIEW\b.*\b(?<![-/])GO(-SEC)?\b/i.test(line)) return 'done';
    if (/\bDONE\s+[KC]\b.*\brelease/i.test(line) || /\bRELEASE CLAIM\b/i.test(line)) return 'done';
    if (/\bPASS\b/i.test(line) && /\brelease|post-release/i.test(line)) return 'done';
    if (/\b(ОТВЕТ ВЛАДЕЛЬЦА|OWNER-ANSWER|decision answered)\b/i.test(line)) return 'done';
    if (/\b(recovered|cycle\s+working again)\b/i.test(line)) return 'done';
    if (/\b(MONEY|ACCESS|PROD|DATA)\b/i.test(line) && /\b(owner|владел|QUESTION)\b/i.test(line)) {
      return 'you';
    }
    if (/\bpermission_prompt|idle_prompt|waiting for permission\b/i.test(line)) return 'you';
    if (/\bboard\s+down\b/i.test(line) || /\bdisk\s+<\s*12/i.test(line)) return 'alarm';
  }

  if (event?.verdict === 'GO' || event?.verdict === 'GO-SEC') return 'done';
  if (event?.verdict === 'NO-GO') return 'wrong';
  if (event?.ownerOnly === true) return 'you';

  return null;
}

/** @param {ReturnType<typeof normalizeSoundSettings>} [settings] */
export function createSoundEventState(settings) {
  return {
    settings: normalizeSoundSettings(settings),
    mergeUntil: { done: 0, wrong: 0, you: 0, alarm: 0 },
    lastDoneAt: 0,
    lastWrongAtByKey: Object.create(null),
    blockedStreakByUnit: Object.create(null),
    laneStoppedAtByKey: Object.create(null),
    ring: [],
  };
}

function pushRing(state, entry, now) {
  const ring = state.ring.concat([
    {
      at: now,
      class: entry.class,
      event: entry.event,
      project: entry.project ?? null,
    },
  ]);
  state.ring = ring.length > RING_MAX ? ring.slice(ring.length - RING_MAX) : ring;
}

function resolveBlockedClass(state, event, now) {
  const unit = extractUnit(event);
  const streak = (state.blockedStreakByUnit[unit] ?? 0) + 1;
  state.blockedStreakByUnit[unit] = streak;
  const laneKey = extractLaneKey(event);
  const stoppedAt = state.laneStoppedAtByKey[laneKey];
  const stoppedLong =
    typeof stoppedAt === 'number' && now - stoppedAt >= BLOCKED_STOP_MS;
  if (streak >= 2 || stoppedLong) return 'wrong';
  return null;
}

function noteLaneStop(state, event, now) {
  if (/\b(stopped|AUTO-STOP|stand down|crash)\b/i.test(lineOf(event))) {
    const laneKey = extractLaneKey(event);
    if (!state.laneStoppedAtByKey[laneKey]) state.laneStoppedAtByKey[laneKey] = now;
  }
  if (/\b(recovered|working again|RESTART)\b/i.test(lineOf(event))) {
    const laneKey = extractLaneKey(event);
    delete state.laneStoppedAtByKey[laneKey];
    const unit = extractUnit(event);
    state.blockedStreakByUnit[unit] = 0;
  }
}

/**
 * @param {ReturnType<typeof createSoundEventState>} state
 * @param {object} event
 * @param {number} [nowMs]
 * @returns {{ state: typeof state, play: string|null, reason?: string }}
 */
export function applySoundEvent(state, event, nowMs = Date.now()) {
  const now = Number(nowMs);
  const settings = state.settings;
  noteLaneStop(state, event, now);

  let soundClass = classifySoundEvent(event);
  if (soundClass === 'blocked') {
    soundClass = resolveBlockedClass(state, event, now);
  } else if (soundClass === 'wrong') {
    state.blockedStreakByUnit[extractUnit(event)] = 0;
  }

  if (!soundClass || !SOUND_CLASSES.includes(soundClass)) {
    return { state, play: null, reason: soundClass === null ? 'silent' : 'unmapped' };
  }

  if (settings.muted) return { state, play: null, reason: 'muted' };
  if (!projectAllowed(settings, event?.project)) {
    return { state, play: null, reason: 'project-filter' };
  }

  if (soundClass === 'you' || soundClass === 'alarm') {
    if (!quietHoursAllowImportantOnly(now, settings)) {
      return { state, play: null, reason: 'quiet-hours' };
    }
  } else if (!quietHoursAllowClass(now, settings)) {
    return { state, play: null, reason: 'quiet-hours' };
  }

  if (now < state.mergeUntil[soundClass]) {
    return { state, play: null, reason: 'merge' };
  }

  if (soundClass === 'done' && now - state.lastDoneAt < DONE_GAP_MS && state.lastDoneAt > 0) {
    return { state, play: null, reason: 'done-gap' };
  }
  if (soundClass === 'wrong') {
    const key = wrongLaneUnitKey(event);
    const last = state.lastWrongAtByKey[key] ?? 0;
    if (now - last < WRONG_GAP_MS && last > 0) {
      return { state, play: null, reason: 'wrong-gap' };
    }
    state.lastWrongAtByKey[key] = now;
  }

  state.mergeUntil[soundClass] = now + MERGE_MS;
  if (soundClass === 'done') state.lastDoneAt = now;

  const label = lineOf(event).slice(0, 120) || String(event?.kind ?? 'event');
  pushRing(state, { class: soundClass, event: label, project: event?.project }, now);

  return { state, play: soundClass };
}

export function getSoundEventRing(state) {
  return state.ring.slice();
}
