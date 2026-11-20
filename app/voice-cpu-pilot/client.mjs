const fail = code => Object.assign(new Error(code), { code });
const canceled = Symbol('canceled');

export function splitLocalText(value) {
  if (typeof value !== 'string' || value.length > 12000) throw fail('local-invalid-text');
  const sentences = value.replace(/\s+/gu, ' ').trim().match(/.*?[.!?…]+(?=\s|$)|.+$/gu) || [];
  const chunks = [];
  for (let sentence of sentences) {
    sentence = sentence.trim();
    while (sentence.length) {
      let end = Math.min(sentence.length, 240);
      if (end < sentence.length) {
        const space = sentence.lastIndexOf(' ', end);
        if (space > 0) end = space;
        else if (/[\uD800-\uDBFF]/u.test(sentence[end - 1])) end--;
      }
      chunks.push(sentence.slice(0, end)); sentence = sentence.slice(end).trimStart();
    }
  }
  if (chunks.length > 120) throw fail('local-invalid-text');
  return chunks;
}

/** The endpoint must belong to the current local origin. There is no fallback route. */
export function createLocalTransport({ fetch: request = globalThis.fetch?.bind(globalThis),
  endpoint = '/api/tts', getToken = () => '' } = {}) {
  if (!/^\/api\/[a-z0-9/-]+$/i.test(endpoint)) throw fail('local-invalid-endpoint');
  return async function synthesize(text, { signal }) {
    const token = await getToken();
    if (signal.aborted) throw fail('local-canceled');
    const response = await request(endpoint, { method: 'POST', cache: 'no-store', signal,
      headers: { 'content-type': 'application/json', 'x-loops-token': token }, body: JSON.stringify({ text }) });
    if (!response.ok) {
      const codes = { 401: 'local-auth', 403: 'local-auth', 409: 'local-busy', 503: 'local-unavailable', 504: 'local-timeout' };
      throw fail(codes[response.status] || 'local-synthesis-failed');
    }
    if (response.headers.get('content-type')?.split(';')[0] !== 'audio/wav') throw fail('local-invalid-audio');
    const reader = response.body.getReader();
    const parts = []; let size = 0;
    try {
      for (;;) {
        const { done, value } = await reader.read();
        if (signal.aborted) throw fail('local-canceled');
        if (done) break;
        size += value.byteLength;
        if (size > 8 * 1024 * 1024) throw fail('local-invalid-audio');
        parts.push(value);
      }
    } finally { await reader.cancel().catch(() => {}); }
    if (!size) throw fail('local-invalid-audio');
    return new Blob(parts, { type: 'audio/wav' });
  };
}

/** speak/cancel/dispose matches the existing message playback surface. */
export function createLocalPlayback({ synthesize, Audio: AudioClass = globalThis.Audio,
  URL: urls = globalThis.URL, onPlayback = () => {}, volume = 0.8, timeoutMs = 30000 } = {}) {
  let active = null, disposed = false, playback = { state: 'idle', engine: 'local' };
  const current = session => active === session;
  const notify = event => { playback = { engine: 'local', ...event }; try { onPlayback(playback); } catch {} };
  function cancel() {
    const session = active;
    if (!session) return;
    active = null; session.abort.abort(); session.release?.(); session.wake(canceled);
    notify({ state: 'idle' });
  }
  async function speak(text, { language = 'ru' } = {}) {
    cancel();
    if (disposed) throw fail('disposed');
    const session = { abort: new AbortController(), release: null };
    session.canceled = new Promise(resolve => { session.wake = resolve; });
    active = session;
    async function bounded(operation, ms = timeoutMs) {
      if (!current(session)) throw canceled;
      let timer;
      try {
        const result = await Promise.race([session.canceled, Promise.resolve().then(() => {
          if (!current(session)) throw canceled;
          return operation();
        }), new Promise((_, reject) => { timer = setTimeout(() => reject(fail('local-timeout')), ms); })]);
        if (!current(session) || result === canceled) throw canceled;
        return result;
      } finally { clearTimeout(timer); }
    }
    try {
      if (!/^ru(?:-|$)/i.test(language)) throw fail('local-language');
      if (!synthesize) throw fail('local-unavailable');
      const chunks = splitLocalText(text);
      for (let index = 0; index < chunks.length; index++) {
        notify({ state: 'preparing', chunk: index + 1, chunks: chunks.length });
        const blob = await bounded(() => synthesize(chunks[index], { signal: session.abort.signal }));
        if (!blob?.size || blob.size > 8 * 1024 * 1024 || blob.type !== 'audio/wav') throw fail('local-invalid-audio');
        const url = urls.createObjectURL(blob);
        let audio;
        session.release = () => {
          if (audio) {
            audio.onended = audio.onerror = audio.onplaying = null;
            try { audio.pause(); audio.removeAttribute?.('src'); audio.load?.(); } catch {}
          }
          urls.revokeObjectURL(url); session.release = null;
        };
        audio = new AudioClass(url);
        audio.volume = Math.max(0, Math.min(1, Number(volume) || 0));
        await bounded(() => new Promise((resolve, reject) => {
          audio.onended = resolve;
          audio.onerror = () => reject(fail('local-playback'));
          audio.onplaying = () => { if (current(session)) notify({ state: 'playing', chunk: index + 1, chunks: chunks.length }); };
          Promise.resolve(audio.play()).catch(error => reject(fail(error?.name === 'NotAllowedError' ? 'autoplay-blocked' : 'local-playback')));
        }), 120000);
        session.release?.();
      }
      if (current(session)) { active = null; notify({ state: 'idle' }); }
      return { status: chunks.length ? 'completed' : 'silent', engine: 'local' };
    } catch (error) {
      if (!current(session) || error === canceled) return { status: 'canceled', engine: 'local' };
      active = null; session.abort.abort(); session.release?.();
      const code = /^local-[a-z-]+$/.test(error?.code || '') || error?.code === 'autoplay-blocked' ? error.code : 'local-unavailable';
      notify({ state: 'error', code }); throw fail(code);
    }
  }
  return { speak, cancel, dispose() { disposed = true; cancel(); }, get playback() { return { ...playback }; } };
}

export function localPlaybackErrorText(code) {
  if (code === 'local-busy') return 'Голос занят. Повторите через несколько секунд.';
  if (code === 'local-language') return 'Этот голос пока поддерживает только русский язык.';
  if (code === 'autoplay-blocked') return 'Браузер запретил воспроизведение. Нажмите кнопку ещё раз.';
  if (code === 'local-timeout') return 'Локальная озвучка не ответила вовремя.';
  return 'Локальная озвучка недоступна. Проверьте установку и запуск пилота.';
}

/** Reserve is opt-in per speak, never a consequence of a local error. */
export function createMessagePlaybackRouter({ local, elevenlabs, elevenConfigured = () => false }) {
  let active = null, disposed = false;
  function cancel() { active?.cancel(); active = null; }
  return {
    async speak(text, { provider = 'local', ...details } = {}) {
      cancel();
      if (disposed) throw fail('disposed');
      if (provider === 'off') return { status: 'silent', engine: 'off' };
      if (!['local', 'elevenlabs'].includes(provider)) throw fail('local-invalid-provider');
      if (provider === 'elevenlabs' && (!elevenlabs || elevenConfigured() !== true)) throw fail('local-reserve-unconfigured');
      active = provider === 'local' ? local : elevenlabs;
      if (!active) throw fail('local-unavailable');
      return active.speak(text, details);
    },
    cancel,
    dispose() { disposed = true; cancel(); local?.dispose(); elevenlabs?.dispose?.(); },
  };
}
