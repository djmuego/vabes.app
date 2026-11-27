const END_RE = /loop finished|exiting/i;
const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;

export const DEFAULT_DOWN_RESTART_SETTINGS = Object.freeze({
  enabled: false,
  afterMinutes: 3,
  maxPerHour: 3,
  maxPerDay: 8,
  perTick: 3,
  lowRamGB: 3,
  maxAgeHours: 12,
});

function emptyState() {
  return { downSince: {}, starts: {}, limitHour: {} };
}

function coerceState(state) {
  const s = state && typeof state === 'object' && !Array.isArray(state) ? state : emptyState();
  const downSince = s.downSince && typeof s.downSince === 'object' && !Array.isArray(s.downSince) ? { ...s.downSince } : {};
  const starts = s.starts && typeof s.starts === 'object' && !Array.isArray(s.starts) ? { ...s.starts } : {};
  const startsOut = {};
  for (const [k, list] of Object.entries(starts)) {
    startsOut[k] = Array.isArray(list) ? list.filter((t) => Number.isFinite(t)) : [];
  }
  const limitHour = s.limitHour && typeof s.limitHour === 'object' && !Array.isArray(s.limitHour) ? { ...s.limitHour } : {};
  return { downSince, starts: startsOut, limitHour };
}

function settingsOf(settings) {
  return { ...DEFAULT_DOWN_RESTART_SETTINGS, ...(settings && typeof settings === 'object' ? settings : {}) };
}

export function laneQualifies(lane, settings, now) {
  if (lane.power !== 'down') return false;
  if (lane.hasStop) return false;
  if (lane.hasRestart) return false;
  if (lane.state === 'provider-limit') return false;
  const last = String(lane.lastLogLine || '');
  if (END_RE.test(last)) return false;
  const age = Number(lane.lastLogAgeMs);
  if (!Number.isFinite(age) || age > settings.maxAgeHours * HOUR) return false;
  return true;
}

function pruneStarts(list, now) {
  return list.filter((t) => now - t < DAY);
}

function hourStarts(list, now) {
  return list.filter((t) => now - t < HOUR).length;
}

function limitHit(list, settings, now) {
  return hourStarts(list, now) >= settings.maxPerHour || list.length >= settings.maxPerDay;
}

export function planDownRestarts({ lanes, now, state, settings, ramFreeGB }) {
  const cfg = settingsOf(settings);
  const next = coerceState(state);
  const events = [];
  const laneList = Array.isArray(lanes) ? lanes : [];
  const tickCap = Number.isFinite(Number(ramFreeGB)) && ramFreeGB < cfg.lowRamGB ? 1 : cfg.perTick;

  for (const lane of laneList) {
    const key = String(lane.n);
    if (lane.power === 'on' || lane.power === 'stopping') {
      delete next.downSince[key];
    } else if (lane.power === 'down' && next.downSince[key] == null) {
      next.downSince[key] = now;
    }
  }

  if (!cfg.enabled) {
    return { start: [], events, state: next };
  }

  const candidates = [];
  for (const lane of laneList) {
    const key = String(lane.n);
    if (!laneQualifies(lane, cfg, now)) continue;
    const since = next.downSince[key];
    if (since == null || now - since < cfg.afterMinutes * 60 * 1000) continue;
    const starts = pruneStarts(next.starts[key] || [], now);
    next.starts[key] = starts;
    if (limitHit(starts, cfg, now)) {
      const hourBucket = Math.floor(now / HOUR);
      if (next.limitHour[key] !== hourBucket) {
        next.limitHour[key] = hourBucket;
        events.push({
          type: 'limit',
          lane: lane.n,
          hourKey: `${key}@${hourBucket}`,
          count: hourStarts(starts, now),
        });
      }
      continue;
    }
    candidates.push({ n: lane.n, since });
  }

  candidates.sort((a, b) => (a.since - b.since) || (a.n - b.n));
  const start = candidates.slice(0, tickCap).map((c) => {
    const key = String(c.n);
    next.starts[key] = pruneStarts(next.starts[key] || [], now);
    next.starts[key].push(now);
    return c.n;
  });

  return { start, events, state: next };
}