const DURATION_KEYS = [
  'dRecognitionMs',
  'dRequestMs',
  'dCliStartMs',
  'dFirstOutputMs',
  'dAnswerMs',
  'dTtsRequestMs',
  'dAudioReadyMs',
  'dPlayingMs',
];

function newTurnId() {
  if (globalThis.crypto?.randomUUID) return globalThis.crypto.randomUUID();
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    return (c === 'x' ? r : (r & 0x3) | 0x8).toString(16);
  });
}

/** In the page, pass globalThis.performance; in tests, inject a clock. */
export function createChatsVoiceLatencyTracker(options = {}) {
  const now = options.now || (() => (typeof performance !== 'undefined' ? performance.now() : Date.now()));
  const request = options.fetch;
  const getToken = options.getToken || (() => '');
  const getEngine = options.getEngine || (() => 'auto');
  let turnId = null;
  let t0 = null;
  const marks = {};
  let serverDurations = null;

  function reset() {
    turnId = null;
    t0 = null;
    serverDurations = null;
    for (const key of Object.keys(marks)) delete marks[key];
  }

  function setServerDurations(durations) {
    serverDurations = durations && typeof durations === 'object' ? { ...durations } : null;
  }

  function mark(stage) {
    if (!turnId) {
      turnId = newTurnId();
      t0 = now();
    }
    marks[stage] = now();
    if (stage === 'recognitionFinal') marks.base = t0;
  }

  function deltas() {
    const base = marks.base ?? t0;
    const ordered = [
      ['dRecognitionMs', 'recognitionFinal'],
      ['dRequestMs', 'requestAccepted'],
      ['dCliStartMs', 'cliStart'],
      ['dFirstOutputMs', 'firstOutput'],
      ['dAnswerMs', 'answerComplete'],
      ['dTtsRequestMs', 'ttsRequest'],
      ['dAudioReadyMs', 'audioReady'],
      ['dPlayingMs', 'playing'],
    ];
    const out = {};
    let prev = base;
    for (const [key, stage] of ordered) {
      if (marks[stage] == null) continue;
      const d = Math.max(0, Math.round(marks[stage] - prev));
      out[key] = d;
      prev = marks[stage];
    }
    return out;
  }

  async function finish(outcome = 'ok', extra = {}) {
    if (!turnId || typeof request !== 'function') return { ok: false, skipped: true };
    const token = getToken();
    if (!token) return { ok: false, skipped: true };
    const body = {
      turnId,
      engine: String(getEngine() || 'auto').toLowerCase(),
      outcome,
      ...deltas(),
      ...(serverDurations || {}),
      ...extra,
    };
    serverDurations = null;
    for (const key of Object.keys(body)) {
      if (!['turnId', 'engine', 'outcome', 'ttsChunks', ...DURATION_KEYS].includes(key)) delete body[key];
    }
    const response = await request('/api/voice-latency-turn', {
      method: 'POST',
      cache: 'no-store',
      headers: { 'content-type': 'application/json', 'x-loops-token': token },
      body: JSON.stringify(body),
    });
    const result = response.ok;
    reset();
    return { ok: result };
  }

  return { mark, finish, reset, setServerDurations, get turnId() { return turnId; } };
}