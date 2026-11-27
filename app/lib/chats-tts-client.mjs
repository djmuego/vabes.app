/** Cancellable MAIN Chats speech playback. This module never selects mascot voices. */
const CHATS_TTS_PREPARE_TIMEOUT = 35000;
const CHATS_TTS_PLAYBACK_TIMEOUT = 45000;
const CHATS_TTS_MAX_AUDIO_BYTES = 8 * 1024 * 1024;
const CHATS_TTS_CANCELED = Symbol('canceled');
const CHATS_TTS_SAFE_CODES = new Set([
  'daily-limit', 'eleven-quota', 'eleven-auth', 'eleven-voice', 'eleven-down',
  'no-key', 'provider-browser', 'invalid-voice', 'invalid-model', 'invalid-provider',
  'network', 'timeout', 'playback-timeout', 'autoplay-blocked', 'playback',
  'invalid-audio', 'audio-too-large', 'browser-unavailable', 'disposed',
  'text-too-long', 'text-too-many-chunks', 'invalid-limits', 'auth-required',
  'settings-auth', 'settings-http', 'settings-invalid',
  'local-unavailable', 'local-busy',
]);

function chatsTtsError(code) {
  const safe = CHATS_TTS_SAFE_CODES.has(code) ? code : 'network';
  const error = new Error(safe);
  error.name = 'ChatsTtsError';
  error.code = safe;
  return error;
}

function chatsTtsNormalizeError(error, fallback = 'network') {
  return chatsTtsError(CHATS_TTS_SAFE_CODES.has(error?.code) ? error.code : fallback);
}

function chatsTtsSafeSliceEnd(text, limit) {
  let end = Math.min(limit, text.length);
  if (end < text.length && /[\uD800-\uDBFF]/u.test(text[end - 1]) && /[\uDC00-\uDFFF]/u.test(text[end])) end -= 1;
  return end;
}

/** Split by sentences and then words; reject excess input instead of truncating it. */
export function splitChatsSpeech(text, { maxChars = 420, maxTotalChars = 12000, maxChunks = 40 } = {}) {
  if (![maxChars, maxTotalChars, maxChunks].every(Number.isSafeInteger) || maxChars < 2 || maxTotalChars < 1 || maxChunks < 1) {
    throw chatsTtsError('invalid-limits');
  }
  const raw = String(text ?? '');
  if (raw.length > maxTotalChars) throw chatsTtsError('text-too-long');
  const normalized = raw.replace(/\s+/gu, ' ').trim();
  if (!normalized) return [];
  const sentences = normalized.match(/.*?[.!?…]+["'»”\])]*(?=\s|$)|.+$/gu) || [normalized];
  const pieces = [];
  for (const sentence of sentences) {
    let remaining = sentence.trim();
    while (remaining.length > maxChars) {
      let end = chatsTtsSafeSliceEnd(remaining, maxChars);
      const space = remaining.lastIndexOf(' ', end);
      if (space > 0) end = space;
      pieces.push(remaining.slice(0, end).trim());
      remaining = remaining.slice(end).trimStart();
    }
    if (remaining) pieces.push(remaining);
  }
  const chunks = [];
  for (const piece of pieces) {
    const last = chunks.length - 1;
    if (last >= 0 && chunks[last].length + 1 + piece.length <= maxChars) chunks[last] += ` ${piece}`;
    else chunks.push(piece);
    if (chunks.length > maxChunks) throw chatsTtsError('text-too-many-chunks');
  }
  return chunks;
}

function chatsTtsVolumeOf(value) {
  if (value == null || value === '') return 0.8;
  const number = Number(value);
  return Number.isFinite(number) ? Math.max(0, Math.min(1, number)) : 0.8;
}

export function createChatsTtsClient(options = {}) {
  const fetchImpl = options.fetch ?? globalThis.fetch?.bind(globalThis);
  const AudioClass = options.Audio ?? globalThis.Audio;
  const objectUrls = options.URL ?? globalThis.URL;
  const AbortClass = options.AbortController ?? globalThis.AbortController;
  const synthesis = options.synthesis;
  const UtteranceClass = options.Utterance;
  const setTimer = options.setTimer ?? globalThis.setTimeout.bind(globalThis);
  const clearTimer = options.clearTimer ?? globalThis.clearTimeout.bind(globalThis);
  const getToken = options.getToken ?? (() => '');
  const defaultSettings = options.getSettings ?? (() => ({}));
  let active = null;
  let disposed = false;

  function current(session) { return active === session && !session.settled; }

  function notify(session, state, extra = {}) {
    try { options.onPlayback?.({ state, engine: session.engine, ...extra }); } catch { /* Observers cannot interrupt cleanup. */ }
  }

  function cleanup(session) {
    for (const release of [...session.cleanups]) {
      session.cleanups.delete(release);
      try { release(); } catch { /* Every remaining resource must still be released. */ }
    }
  }

  function finish(session, status, error) {
    if (!current(session)) return;
    session.settled = true;
    active = null;
    session.wakeCancel(CHATS_TTS_CANCELED);
    try { session.controller?.abort(); } catch { /* Abort is best effort; session guards remain authoritative. */ }
    cleanup(session);
    if (error) {
      const safe = chatsTtsNormalizeError(error);
      notify(session, 'error', { code: safe.code });
      session.reject(safe);
    } else {
      const latencyOutcome = status === 'canceled' ? 'cancel' : 'ok';
      notify(session, 'idle', { latencyOutcome, chunks: session.chunks || 0 });
      session.resolve({ status, engine: session.engine, ...(session.chunks ? { chunks: session.chunks } : {}) });
    }
  }

  function cancel() { if (active) finish(active, 'canceled'); }

  async function bounded(session, operation, timeout = CHATS_TTS_PREPARE_TIMEOUT, timeoutCode = 'timeout') {
    if (!current(session)) throw CHATS_TTS_CANCELED;
    let timer;
    const timeoutPromise = new Promise((_, reject) => {
      timer = setTimer(() => reject(chatsTtsError(timeoutCode)), timeout);
    });
    const clear = () => clearTimer(timer);
    session.cleanups.add(clear);
    try {
      const result = await Promise.race([
        Promise.resolve().then(() => {
          if (!current(session)) throw CHATS_TTS_CANCELED;
          return operation();
        }),
        session.cancelPromise,
        timeoutPromise,
      ]);
      if (result === CHATS_TTS_CANCELED || !current(session)) throw CHATS_TTS_CANCELED;
      return result;
    } finally {
      session.cleanups.delete(clear);
      clear();
    }
  }

  async function errorFromResponse(response) {
    let payload;
    try { payload = await response.json(); } catch { /* Never surface provider text or HTML. */ }
    const code = payload?.error?.code ?? payload?.error ?? payload?.code;
    if (CHATS_TTS_SAFE_CODES.has(code)) return chatsTtsError(code);
    if (response.status === 401 || response.status === 403) return chatsTtsError('eleven-auth');
    if (response.status === 429) return chatsTtsError('eleven-quota');
    return chatsTtsError('network');
  }

  async function fetchLocalAudio(session, text) {
    if (!fetchImpl) throw chatsTtsError('network');
    return bounded(session, async () => {
      const token = await getToken();
      for (let attempt = 0; attempt <= 8; attempt += 1) {
        if (!current(session)) throw CHATS_TTS_CANCELED;
        const response = await fetchImpl('/api/tts', {
          method: 'POST',
          headers: { 'content-type': 'application/json', 'x-loops-token': token },
          cache: 'no-store',
          signal: session.controller?.signal,
          body: JSON.stringify({ text }),
        });
        if (!current(session)) throw CHATS_TTS_CANCELED;
        if (response.status === 409 && attempt < 8) {
          await bounded(session, () => new Promise((resolve, reject) => {
            const timer = setTimer(() => resolve(), 250);
            session.cleanups.add(() => clearTimer(timer));
            session.cancelPromise.then(() => reject(CHATS_TTS_CANCELED), () => reject(CHATS_TTS_CANCELED));
          }), 2000);
          continue;
        }
        if (!response.ok) {
          if (response.status === 503) throw chatsTtsError('local-unavailable');
          if (response.status === 401 || response.status === 403) throw chatsTtsError('auth-required');
          if (response.status === 409) throw chatsTtsError('local-busy');
          if (response.status === 400 || response.status === 413) throw chatsTtsError('text-too-long');
          throw chatsTtsError('network');
        }
        const mime = String(response.headers?.get?.('content-type') || '').split(';')[0].trim().toLowerCase();
        if (mime !== 'audio/wav') throw chatsTtsError('invalid-audio');
        const length = Number(response.headers?.get?.('content-length'));
        if (Number.isFinite(length) && length > CHATS_TTS_MAX_AUDIO_BYTES) throw chatsTtsError('audio-too-large');
        let blob;
        if (response.body?.getReader) {
          const reader = response.body.getReader();
          const release = () => { try { Promise.resolve(reader.cancel()).catch(() => {}); } catch {} };
          session.cleanups.add(release);
          try {
            const parts = [];
            let size = 0;
            for (;;) {
              const part = await reader.read();
              if (!current(session)) throw CHATS_TTS_CANCELED;
              if (part.done) break;
              size += part.value.byteLength;
              if (size > CHATS_TTS_MAX_AUDIO_BYTES) throw chatsTtsError('audio-too-large');
              parts.push(part.value);
            }
            blob = new Blob(parts, { type: 'audio/wav' });
          } finally {
            session.cleanups.delete(release);
            release();
          }
        } else {
          blob = await response.blob();
        }
        if (!current(session)) throw CHATS_TTS_CANCELED;
        if (!blob?.size) throw chatsTtsError('invalid-audio');
        if (blob.size > CHATS_TTS_MAX_AUDIO_BYTES) throw chatsTtsError('audio-too-large');
        return blob;
      }
      throw chatsTtsError('local-busy');
    });
  }

  async function fetchAudio(session, text, voice, language) {
    if (!fetchImpl) throw chatsTtsError('network');
    return bounded(session, async () => {
      const token = await getToken();
      if (!current(session)) throw CHATS_TTS_CANCELED;
      const response = await fetchImpl('/api/owl', {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-loops-token': token },
        cache: 'no-store',
        signal: session.controller?.signal,
        body: JSON.stringify({ op: 'tts', lang: language, text,
          voice: language === 'en' ? voice.voiceEn : voice.voiceRu,
          model: voice.model, speed: voice.speed }),
      });
      if (!current(session)) throw CHATS_TTS_CANCELED;
      if (!response.ok) throw await errorFromResponse(response);
      const mime = String(response.headers?.get?.('content-type') || '').split(';')[0].trim().toLowerCase();
      if (mime !== 'audio/mpeg') throw chatsTtsError('invalid-audio');
      const length = Number(response.headers?.get?.('content-length'));
      if (Number.isFinite(length) && length > CHATS_TTS_MAX_AUDIO_BYTES) throw chatsTtsError('audio-too-large');
      let blob;
      if (response.body?.getReader) {
        const reader = response.body.getReader();
        const release = () => { try { Promise.resolve(reader.cancel()).catch(() => {}); } catch {} };
        session.cleanups.add(release);
        try {
          const parts = [];
          let size = 0;
          for (;;) {
            const part = await reader.read();
            if (!current(session)) throw CHATS_TTS_CANCELED;
            if (part.done) break;
            size += part.value.byteLength;
            if (size > CHATS_TTS_MAX_AUDIO_BYTES) throw chatsTtsError('audio-too-large');
            parts.push(part.value);
          }
          blob = new Blob(parts, { type: 'audio/mpeg' });
        } finally {
          session.cleanups.delete(release);
          release();
        }
      } else {
        blob = await response.blob();
      }
      if (!current(session)) throw CHATS_TTS_CANCELED;
      if (!blob?.size) throw chatsTtsError('invalid-audio');
      if (blob.size > CHATS_TTS_MAX_AUDIO_BYTES) throw chatsTtsError('audio-too-large');
      return blob;
    });
  }

  async function playAudio(session, blob, voice, chunk) {
    if (!current(session)) throw CHATS_TTS_CANCELED;
    if (!AudioClass || !objectUrls?.createObjectURL || !objectUrls?.revokeObjectURL) throw chatsTtsError('playback');
    const url = objectUrls.createObjectURL(blob);
    let audio;
    let ended = false;
    let playing = false;
    let released = false;
    const release = () => {
      if (released) return;
      released = true;
      ended = true;
      if (audio) {
        audio.onended = null;
        audio.onerror = null;
        audio.onplaying = null;
        try { audio.pause(); } catch {}
        try { audio.removeAttribute?.('src'); audio.src = ''; audio.load?.(); } catch {}
      }
      objectUrls.revokeObjectURL(url);
    };
    session.cleanups.add(release);
    try {
      audio = new AudioClass(url);
      audio.volume = chatsTtsVolumeOf(voice.volume);
      await bounded(session, () => new Promise((resolve, reject) => {
        const started = () => {
          if (ended || playing || !current(session)) return;
          playing = true;
          notify(session, 'playing', { chunk, chunks: session.chunks });
        };
        const failed = (error) => {
          if (ended || !current(session)) return;
          ended = true;
          reject(chatsTtsError(error?.name === 'NotAllowedError' ? 'autoplay-blocked' : 'playback'));
        };
        audio.onended = () => { if (!ended && current(session)) { ended = true; resolve(); } };
        audio.onerror = failed;
        audio.onplaying = started;
        try { Promise.resolve(audio.play()).then(started, failed); } catch (error) { failed(error); }
      }), CHATS_TTS_PLAYBACK_TIMEOUT, 'playback-timeout');
    } finally {
      session.cleanups.delete(release);
      release();
    }
  }

  async function playBrowser(session, text, voice, language, chunk) {
    if (!synthesis?.speak || !UtteranceClass) throw chatsTtsError('browser-unavailable');
    const utterance = new UtteranceClass(text);
    utterance.lang = language === 'en' ? 'en-US' : 'ru-RU';
    utterance.volume = chatsTtsVolumeOf(voice.volume);
    if (Number.isFinite(Number(voice.speed)) && Number(voice.speed) > 0) utterance.rate = Number(voice.speed);
    const selected = language === 'en' ? voice.voiceEn : voice.voiceRu;
    const voices = synthesis.getVoices?.() || [];
    const exactVoice = voices.find((entry) => (entry.voiceURI === selected || entry.name === selected) && String(entry.lang).toLowerCase().startsWith(language));
    if (exactVoice) utterance.voice = exactVoice;
    let ended = false;
    let playing = false;
    let released = false;
    const release = () => {
      if (released) return;
      released = true;
      ended = true;
      utterance.onstart = null;
      utterance.onend = null;
      utterance.onerror = null;
      synthesis.cancel?.();
    };
    session.cleanups.add(release);
    try {
      await bounded(session, () => new Promise((resolve, reject) => {
        utterance.onstart = () => {
          if (ended || playing || !current(session)) return;
          playing = true;
          notify(session, 'playing', { chunk, chunks: session.chunks });
        };
        utterance.onend = () => { if (!ended && current(session)) { ended = true; resolve(); } };
        utterance.onerror = (event) => {
          if (ended || !current(session)) return;
          ended = true;
          reject(chatsTtsError(event?.error === 'not-allowed' ? 'autoplay-blocked' : 'playback'));
        };
        try { synthesis.speak(utterance); } catch { reject(chatsTtsError('playback')); }
      }), CHATS_TTS_PLAYBACK_TIMEOUT, 'playback-timeout');
    } finally {
      session.cleanups.delete(release);
      release();
    }
  }

  async function run(session, text, language, getSettings) {
    try {
      const settings = await bounded(session, () => getSettings({ signal: session.controller?.signal }));
      const voice = { ...settings?.voice };
      const provider = voice.provider ?? 'auto';
      if (provider === 'off' || voice.speakReplies === false) { finish(session, 'silent'); return; }
      if (!['auto', 'elevenlabs', 'browser', 'local'].includes(provider)) throw chatsTtsError('invalid-provider');
      session.engine = provider === 'browser' ? 'browser' : provider === 'local' ? 'local' : 'elevenlabs';
      const chunks = splitChatsSpeech(text);
      session.chunks = chunks.length;
      if (!chunks.length) { finish(session, 'silent'); return; }
      if (session.engine === 'elevenlabs' && settings?.eleven?.configured !== true) throw chatsTtsError('no-key');
      for (let i = 0; i < chunks.length; i += 1) {
        if (!current(session)) return;
        notify(session, 'preparing', { chunk: i + 1, chunks: chunks.length });
        if (session.engine === 'browser') await playBrowser(session, chunks[i], voice, language, i + 1);
        else if (session.engine === 'local') {
          const blob = await fetchLocalAudio(session, chunks[i]);
          await playAudio(session, blob, voice, i + 1);
        } else {
          const blob = await fetchAudio(session, chunks[i], voice, language);
          await playAudio(session, blob, voice, i + 1);
        }
      }
      finish(session, 'completed');
    } catch (error) {
      if (error !== CHATS_TTS_CANCELED && current(session)) finish(session, null, error);
    }
  }

  function speak(text, { language = 'ru', getSettings = defaultSettings } = {}) {
    cancel();
    if (disposed) return Promise.reject(chatsTtsError('disposed'));
    let resolve;
    let reject;
    let wakeCancel;
    const result = new Promise((yes, no) => { resolve = yes; reject = no; });
    const session = {
      resolve, reject, engine: 'off', chunks: 0, settled: false, cleanups: new Set(),
      controller: AbortClass ? new AbortClass() : null,
      cancelPromise: new Promise((wake) => { wakeCancel = wake; }),
      wakeCancel: (value) => wakeCancel(value),
    };
    active = session;
    notify(session, 'preparing');
    void run(session, text, String(language).toLowerCase().startsWith('en') ? 'en' : 'ru', getSettings);
    return result;
  }

  function dispose() { disposed = true; cancel(); }
  return { speak, cancel, dispose };
}
