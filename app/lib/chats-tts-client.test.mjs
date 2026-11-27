import nodeTest from 'node:test';
import assert from 'node:assert/strict';
import { createChatsTtsClient, splitChatsSpeech } from './chats-tts-client.mjs';

// All dependencies are local doubles: these tests never call a provider or play sound.
const test = (name, fn) => nodeTest(name, { timeout: 3000 }, fn);
const flush = async () => {
  for (let index = 0; index < 5; index += 1) await new Promise(setImmediate);
};
const deferred = () => {
  let resolve;
  let reject;
  const promise = new Promise((yes, no) => { resolve = yes; reject = no; });
  return { promise, resolve, reject };
};
const audioResponse = (bytes = new Uint8Array([73, 68, 51, 4])) => new Response(bytes, {
  status: 200,
  headers: { 'content-type': 'audio/mpeg' },
});
const errorResponse = (code, status = 429) => new Response(JSON.stringify({
  ok: false, error: code, message: 'PRIVATE_PROVIDER_PAYLOAD secret-account-value',
}), { status, headers: { 'content-type': 'application/json' } });
const settings = (voice = {}, eleven = {}) => ({
  voice: {
    provider: 'auto',
    voiceRu: 'abcdefghijklmnopqrst',
    voiceEn: 'ABCDEFGHIJKLMNOPQRST',
    model: 'eleven_flash_v2_5', speed: 1.07, volume: 0.3, speakReplies: true,
    ...voice,
  },
  eleven: { configured: true, ...eleven },
});

function harness(options = {}) {
  const requests = [];
  const audio = [];
  const events = [];
  const created = [];
  const revoked = [];
  const spoken = [];
  const timers = new Map();
  let timerId = 0;
  let cancelCount = 0;
  const currentSettings = options.settings ?? settings();

  class FakeAudio {
    constructor(src) {
      this.src = src ?? '';
      this.paused = true;
      this.duration = 1;
      this.listeners = new Map();
      this.pauseCount = 0;
      audio.push(this);
    }
    addEventListener(name, fn) {
      if (!this.listeners.has(name)) this.listeners.set(name, new Set());
      this.listeners.get(name).add(fn);
    }
    removeEventListener(name, fn) { this.listeners.get(name)?.delete(fn); }
    emit(name, event = {}) {
      this[`on${name}`]?.(event);
      for (const fn of this.listeners.get(name) ?? []) fn(event);
    }
    play() {
      this.paused = false;
      if (options.play) return options.play(this);
      queueMicrotask(() => this.emit('playing'));
      return Promise.resolve();
    }
    pause() { this.paused = true; this.pauseCount += 1; }
    removeAttribute(name) { if (name === 'src') this.src = ''; }
    load() {}
  }

  class FakeUtterance {
    constructor(text) { this.text = text; }
  }

  const synthesis = {
    cancel() { cancelCount += 1; },
    getVoices() { return [{ lang: 'ru-RU', name: 'Russian' }, { lang: 'en-US', name: 'English' }]; },
    speak(utterance) {
      spoken.push(utterance);
      queueMicrotask(() => utterance.onstart?.());
    },
  };
  const client = createChatsTtsClient({
    fetch: async (url, init) => {
      requests.push({ url, init, body: JSON.parse(init.body) });
      return options.fetch ? options.fetch(url, init) : audioResponse();
    },
    Audio: FakeAudio,
    URL: {
      createObjectURL(blob) {
        const url = `blob:test-${created.length + 1}`;
        created.push({ url, blob });
        return url;
      },
      revokeObjectURL(url) { revoked.push(url); },
    },
    AbortController,
    getToken: () => 'test-page-token',
    getSettings: options.getSettings ?? (() => currentSettings),
    synthesis,
    Utterance: FakeUtterance,
    onPlayback: (event) => events.push(event),
    setTimer: (fn, delay) => {
      const id = ++timerId;
      timers.set(id, { fn, delay });
      return id;
    },
    clearTimer: (id) => timers.delete(id),
  });

  return {
    client, requests, audio, events, created, revoked, spoken, timers, currentSettings,
    get cancelCount() { return cancelCount; },
    fireTimer(delay) {
      const timer = [...timers].find(([, entry]) => entry.delay === delay);
      assert.ok(timer, `Expected an active ${delay}ms timer`);
      timers.delete(timer[0]);
      timer[1].fn();
    },
    async finish() {
      await flush();
      assert.ok(audio.length > 0, 'Expected an audio instance');
      audio.at(-1).emit('ended');
      await flush();
    },
  };
}

function typedCode(code) {
  return (error) => {
    assert.ok(error instanceof Error);
    assert.equal(error.code, code);
    assert.doesNotMatch(error.message, /PRIVATE_PROVIDER_PAYLOAD|secret-account-value/);
    return true;
  };
}

test('split: sentence boundaries, word boundaries and emoji survive without truncation', () => {
  const source = 'Hello world. Second sentence! Last sentence?';
  const chunks = splitChatsSpeech(source, { maxChars: 19 });
  assert.deepEqual(chunks, ['Hello world.', 'Second sentence!', 'Last sentence?']);
  const words = 'alpha bravo charlie delta echo foxtrot golf';
  assert.equal(splitChatsSpeech(words, { maxChars: 17 }).join(' '), words);
  const unicode = '🦉'.repeat(43);
  const unicodeChunks = splitChatsSpeech(unicode, { maxChars: 9 });
  assert.equal(unicodeChunks.join(''), unicode);
  assert.ok(unicodeChunks.every((chunk) => chunk.length <= 9));
  assert.ok(unicodeChunks.every((chunk) => !/^[\uDC00-\uDFFF]|[\uD800-\uDBFF]$/.test(chunk)));
});

test('split: long unbroken text is bounded, while limits reject instead of truncating', () => {
  const source = 'abcdefghij'.repeat(90);
  const chunks = splitChatsSpeech(source);
  assert.equal(chunks.join(''), source);
  assert.ok(chunks.every((chunk) => chunk.length <= 420));
  assert.throws(() => splitChatsSpeech('a'.repeat(12001)), typedCode('text-too-long'));
  assert.throws(() => splitChatsSpeech('abcdefghijklmno', { maxChars: 3, maxChunks: 4 }), typedCode('text-too-many-chunks'));
  assert.deepEqual(splitChatsSpeech(' \n\t '), []);
});

test('ElevenLabs uses selected voice/model/speed, page token and same-origin endpoint', async () => {
  const h = harness();
  const result = h.client.speak('Привет.');
  await flush();
  assert.equal(h.requests.length, 1);
  const request = h.requests[0];
  assert.equal(request.url, '/api/owl');
  assert.equal(request.init.method, 'POST');
  assert.equal(new Headers(request.init.headers).get('x-loops-token'), 'test-page-token');
  assert.equal(new Headers(request.init.headers).get('content-type'), 'application/json');
  assert.deepEqual(request.body, {
    op: 'tts', text: 'Привет.', lang: 'ru', voice: 'abcdefghijklmnopqrst',
    model: 'eleven_flash_v2_5', speed: 1.07,
  });
  assert.equal(h.audio[0].volume, 0.3);
  await h.finish();
  assert.equal((await result).status, 'completed');
  assert.equal((await result).engine, 'elevenlabs');
  assert.deepEqual(h.revoked, h.created.map(({ url }) => url));
  assert.equal(h.timers.size, 0);
  assert.ok(h.events.some((event) => event.state === 'playing' && event.engine === 'elevenlabs'));
  assert.equal(h.events.at(-1).state, 'idle');
});

test('English uses the configured English voice and per-speak settings override', async () => {
  const h = harness({ settings: settings({ provider: 'off' }) });
  const result = h.client.speak('Hello!', { language: 'en', getSettings: () => settings({ speed: 0.93 }) });
  await flush();
  assert.equal(h.requests[0].body.lang, 'en');
  assert.equal(h.requests[0].body.voice, 'ABCDEFGHIJKLMNOPQRST');
  assert.equal(h.requests[0].body.speed, 0.93);
  await h.finish();
  assert.equal((await result).status, 'completed');
});

test('chunks play sequentially and only then request the next audio', async () => {
  const h = harness();
  const text = ['A'.repeat(205) + '.', 'B'.repeat(205) + '.', 'C'.repeat(205) + '.'].join(' ');
  const expected = splitChatsSpeech(text);
  assert.ok(expected.length > 1);
  const result = h.client.speak(text);
  for (let index = 0; index < expected.length; index += 1) {
    await flush();
    assert.equal(h.requests.length, index + 1);
    assert.equal(h.requests[index].body.text, expected[index]);
    h.audio[index].emit('ended');
  }
  assert.equal((await result).status, 'completed');
  assert.equal(h.requests.length, expected.length);
  assert.deepEqual(h.revoked, h.created.map(({ url }) => url));
  assert.equal(h.spoken.length, 0);
});

test('volume honors zero, clamps limits and defaults to 0.8', async () => {
  for (const [volume, expected] of [[0, 0], [-1, 0], [2, 1], [undefined, 0.8]]) {
    const h = harness({ settings: settings({ volume }) });
    const result = h.client.speak('Volume.');
    await flush();
    assert.equal(h.audio[0].volume, expected);
    await h.finish();
    assert.equal((await result).status, 'completed');
  }
});

test('off and disabled reply speech are silent without audio or TTS calls', async () => {
  for (const voice of [{ provider: 'off' }, { speakReplies: false }]) {
    const h = harness({ settings: settings(voice) });
    const result = await h.client.speak('Do not speak.');
    assert.equal(result.status, 'silent');
    assert.equal(result.engine, 'off');
    assert.equal(h.requests.length, 0);
    assert.equal(h.audio.length, 0);
    assert.equal(h.spoken.length, 0);
    assert.equal(h.timers.size, 0);
  }
});

test('auto and ElevenLabs without a configured key reject without browser fallback', async () => {
  for (const provider of ['auto', 'elevenlabs']) {
    const h = harness({ settings: settings({ provider }, { configured: false }) });
    await assert.rejects(h.client.speak('No key.'), typedCode('no-key'));
    assert.equal(h.requests.length, 0);
    assert.equal(h.spoken.length, 0);
    assert.equal(h.audio.length, 0);
  }
});

test('explicit browser speech honors language and volume without a TTS request', async () => {
  for (const language of ['ru', 'en']) {
    const h = harness({ settings: settings({ provider: 'browser', volume: 0 }) });
    const result = h.client.speak('Explicit browser.', { language });
    await flush();
    assert.equal(h.spoken.length, 1);
    assert.match(h.spoken[0].lang, new RegExp(`^${language}(?:-|$)`));
    assert.equal(h.spoken[0].volume, 0);
    assert.equal(h.requests.length, 0);
    h.spoken[0].onend?.();
    assert.equal((await result).engine, 'browser');
    assert.equal((await result).status, 'completed');
    assert.equal(h.timers.size, 0);
  }
});

test('known server errors are typed and never expose provider messages or fall back', async () => {
  for (const code of ['daily-limit', 'eleven-quota', 'eleven-auth', 'no-key']) {
    const h = harness({ fetch: () => errorResponse(code) });
    await assert.rejects(h.client.speak('Provider error.'), typedCode(code));
    assert.equal(h.requests.length, 1);
    assert.equal(h.spoken.length, 0);
    assert.equal(h.audio.length, 0);
    assert.equal(h.timers.size, 0);
    assert.ok(h.events.some((event) => event.state === 'error' && event.code === code));
  }
});

test('network failure is sanitized and is not retried', async () => {
  const h = harness({ fetch: () => { throw new Error('PRIVATE_PROVIDER_PAYLOAD secret-account-value'); } });
  await assert.rejects(h.client.speak('Network.'), typedCode('network'));
  assert.equal(h.requests.length, 1);
  assert.equal(h.spoken.length, 0);
});

test('settings failures keep safe actionable codes without leaking the original error', async () => {
  for (const code of ['settings-auth', 'settings-http', 'settings-invalid']) {
    const h = harness({ getSettings: () => {
      throw Object.assign(new Error('PRIVATE_PROVIDER_PAYLOAD secret-account-value'), { code });
    } });
    await assert.rejects(h.client.speak('Settings error.'), typedCode(code));
    assert.equal(h.requests.length, 0);
    assert.equal(h.audio.length, 0);
    assert.equal(h.spoken.length, 0);
    assert.equal(h.timers.size, 0);
  }
});

test('streamed media is assembled and its reader is released', async () => {
  const parts = [new Uint8Array([73, 68, 51]), new Uint8Array([4, 5, 6, 7])];
  let reads = 0;
  let canceled = 0;
  const h = harness({ fetch: () => ({
    ok: true,
    headers: new Headers({ 'content-type': 'audio/mpeg; charset=binary' }),
    body: { getReader: () => ({
      read: async () => reads < parts.length ? { value: parts[reads++], done: false } : { done: true },
      cancel: async () => { canceled += 1; },
    }) },
  }) });
  const result = h.client.speak('Stream.');
  await flush();
  assert.equal(reads, 2);
  assert.equal(h.created[0].blob.size, 7);
  assert.ok(canceled > 0);
  await h.finish();
  assert.equal((await result).status, 'completed');
});

test('streaming byte limit stops reading as soon as the cumulative cap is crossed', async () => {
  const parts = [new Uint8Array(4 * 1024 * 1024), new Uint8Array(4 * 1024 * 1024), new Uint8Array([1]), new Uint8Array([2])];
  let reads = 0;
  let canceled = 0;
  const h = harness({ fetch: () => ({
    ok: true,
    headers: new Headers({ 'content-type': 'audio/mpeg' }),
    body: { getReader: () => ({
      read: async () => reads < parts.length ? { value: parts[reads++], done: false } : { done: true },
      cancel: async () => { canceled += 1; },
    }) },
  }) });
  await assert.rejects(h.client.speak('Oversize stream.'), typedCode('audio-too-large'));
  assert.equal(reads, 3);
  assert.ok(canceled > 0);
  assert.equal(h.audio.length, 0);
  assert.equal(h.created.length, 0);
  assert.equal(h.timers.size, 0);
});

test('non-audio success responses and oversized media cannot play', async () => {
  const cases = [
    [() => new Response('<html>login</html>', { headers: { 'content-type': 'text/html' } }), 'invalid-audio'],
    [() => audioResponse(new Uint8Array(8 * 1024 * 1024 + 1)), 'audio-too-large'],
  ];
  for (const [fetch, code] of cases) {
    const h = harness({ fetch });
    await assert.rejects(h.client.speak('Invalid media.'), typedCode(code));
    assert.equal(h.audio.length, 0);
    assert.equal(h.created.length, 0);
    assert.equal(h.spoken.length, 0);
    assert.equal(h.timers.size, 0);
  }
});

test('cancel settles immediately even when settings ignores AbortSignal', async () => {
  const pending = deferred();
  let signal;
  const h = harness({ getSettings: (options) => { signal = options.signal; return pending.promise; } });
  let settled;
  const result = h.client.speak('Waiting settings.').then((value) => { settled = value; return value; });
  await flush();
  h.client.cancel();
  await flush();
  assert.equal(settled?.status, 'canceled');
  assert.equal(signal.aborted, true);
  pending.resolve(settings());
  await flush();
  assert.equal(h.requests.length, 0);
  assert.equal(h.audio.length, 0);
  assert.equal(h.timers.size, 0);
  await result;
});

test('cancel settles immediately even when fetch ignores AbortSignal', async () => {
  const pending = deferred();
  const h = harness({ fetch: () => pending.promise });
  let settled;
  const result = h.client.speak('Waiting fetch.').then((value) => { settled = value; return value; });
  await flush();
  h.client.cancel();
  await flush();
  assert.equal(settled?.status, 'canceled');
  assert.equal(h.requests[0].init.signal.aborted, true);
  pending.resolve(audioResponse());
  await flush();
  assert.equal(h.audio.length, 0);
  assert.equal(h.created.length, 0);
  assert.equal(h.timers.size, 0);
  await result;
});

test('new speak replaces current audio and stale end events cannot finish the new call', async () => {
  const h = harness();
  const first = h.client.speak('First call.');
  await flush();
  const oldAudio = h.audio[0];
  const staleEnd = oldAudio.onended;
  const second = h.client.speak('Second call.');
  let secondResult;
  second.then((value) => { secondResult = value; });
  await flush();
  assert.equal((await first).status, 'canceled');
  assert.ok(oldAudio.pauseCount > 0);
  assert.ok(h.revoked.includes(h.created[0].url));
  staleEnd?.();
  oldAudio.emit('ended');
  await flush();
  assert.equal(secondResult, undefined);
  assert.equal(h.requests.length, 2);
  h.audio[1].emit('ended');
  assert.equal((await second).status, 'completed');
});

test('late rejected play promises after cancellation cannot affect replacement', async () => {
  const play = deferred();
  let calls = 0;
  const h = harness({ play: () => (++calls === 1 ? play.promise : Promise.resolve()) });
  const first = h.client.speak('First call.');
  await flush();
  const second = h.client.speak('Second call.');
  await flush();
  const eventCount = h.events.length;
  play.reject(Object.assign(new Error('Autoplay denied'), { name: 'NotAllowedError' }));
  await flush();
  assert.equal(h.events.length, eventCount);
  assert.equal((await first).status, 'canceled');
  h.audio[1].emit('ended');
  assert.equal((await second).status, 'completed');
});

test('autoplay rejection gives a typed error and cleans audio resources', async () => {
  const h = harness({ play: () => Promise.reject(Object.assign(new Error('Blocked'), { name: 'NotAllowedError' })) });
  await assert.rejects(h.client.speak('Blocked.'), typedCode('autoplay-blocked'));
  assert.deepEqual(h.revoked, h.created.map(({ url }) => url));
  assert.ok(h.audio[0].pauseCount > 0);
  assert.equal(h.spoken.length, 0);
  assert.equal(h.timers.size, 0);
});

test('settings and fetch watchdogs abort and reject after 35 seconds', async () => {
  for (const phase of ['settings', 'fetch']) {
    const pending = deferred();
    let settingsSignal;
    const h = harness(phase === 'settings'
      ? { getSettings: ({ signal }) => { settingsSignal = signal; return pending.promise; } }
      : { fetch: () => pending.promise });
    const rejection = assert.rejects(h.client.speak('Timeout.'), typedCode('timeout'));
    await flush();
    h.fireTimer(35000);
    await rejection;
    assert.equal((settingsSignal ?? h.requests[0].init.signal).aborted, true);
    pending.resolve(phase === 'settings' ? settings() : audioResponse());
    await flush();
    assert.equal(h.audio.length, 0);
    assert.equal(h.timers.size, 0);
  }
});

test('playback watchdog stops stalled sound after 45 seconds', async () => {
  const h = harness();
  const rejection = assert.rejects(h.client.speak('Stalled sound.'), typedCode('playback-timeout'));
  await flush();
  h.fireTimer(45000);
  await rejection;
  assert.ok(h.audio[0].pauseCount > 0);
  assert.deepEqual(h.revoked, h.created.map(({ url }) => url));
  assert.equal(h.timers.size, 0);
});

test('browser cancellation ignores late utterance completion and stops synthesis', async () => {
  const h = harness({ settings: settings({ provider: 'browser' }) });
  const first = h.client.speak('First browser call.');
  await flush();
  const staleEnd = h.spoken[0].onend;
  const second = h.client.speak('Second browser call.');
  await flush();
  let secondResult;
  second.then((value) => { secondResult = value; });
  staleEnd?.();
  await flush();
  assert.equal((await first).status, 'canceled');
  assert.equal(secondResult, undefined);
  assert.ok(h.cancelCount > 0);
  h.spoken[1].onend?.();
  assert.equal((await second).status, 'completed');
});

test('replaced browser cleanup cancels synthesis once and cannot cancel its successor', async () => {
  const h = harness({ settings: settings({ provider: 'browser' }) });
  const first = h.client.speak('Replace this browser call.');
  await flush();
  assert.equal(h.cancelCount, 0);
  let secondResult;
  const second = h.client.speak('Keep this browser call.');
  second.then((value) => { secondResult = value; });
  await flush();
  assert.equal((await first).status, 'canceled');
  assert.equal(h.cancelCount, 1, 'Cancel and old playback finally must share one cleanup');
  assert.equal(h.spoken.length, 2);
  assert.equal(secondResult, undefined);
  assert.equal(typeof h.spoken[1].onend, 'function');
  h.spoken[1].onend();
  assert.equal((await second).status, 'completed');
  assert.equal(h.cancelCount, 2, 'Normal successor completion performs its own cleanup once');
  assert.equal(h.timers.size, 0);
});

test('dispose is idempotent, cancels playback and cleans handlers/URLs/timers', async () => {
  const h = harness();
  const result = h.client.speak('Dispose.');
  await flush();
  h.client.dispose();
  h.client.dispose();
  assert.equal((await result).status, 'canceled');
  assert.ok(h.audio[0].pauseCount > 0);
  assert.equal(h.audio[0].onended == null, true);
  assert.equal(h.audio[0].onerror == null, true);
  assert.deepEqual(h.revoked, h.created.map(({ url }) => url));
  assert.equal(h.timers.size, 0);
});

test('overlong requests fail before TTS network or audio', async () => {
  const h = harness();
  await assert.rejects(h.client.speak('a'.repeat(12001)), typedCode('text-too-long'));
  assert.equal(h.requests.length, 0);
  assert.equal(h.audio.length, 0);
});

const wavResponse = (bytes = new Uint8Array([82, 73, 70, 70, 1, 2])) => new Response(bytes, {
  status: 200,
  headers: { 'content-type': 'audio/wav' },
});
const minimalWavBody = () => {
  const bytes = new Uint8Array(48);
  bytes.set([82, 73, 70, 70], 0);
  bytes.set([87, 65, 86, 69], 8);
  return bytes;
};
const localPlayThrough = (audio) => {
  queueMicrotask(() => {
    audio.emit('playing');
    audio.emit('ended');
  });
  return Promise.resolve();
};

test('local: asks /api/tts with token and JSON body, not /api/owl', async () => {
  const h = harness({ settings: settings({ provider: 'local' }), fetch: () => wavResponse() });
  const result = h.client.speak('Локально.');
  await flush();
  assert.equal(h.requests.length, 1);
  assert.equal(h.requests[0].url, '/api/tts');
  assert.equal(h.requests[0].init.method, 'POST');
  assert.deepEqual(JSON.parse(h.requests[0].init.body), { text: 'Локально.' });
  assert.equal(new Headers(h.requests[0].init.headers).get('x-loops-token'), 'test-page-token');
  await h.finish();
  assert.equal((await result).engine, 'local');
});

test('local: maps route errors and retries 409 then plays', async () => {
  let ttsCalls = 0;
  const h = harness({
    settings: settings({ provider: 'local' }),
    fetch: () => {
      ttsCalls += 1;
      if (ttsCalls < 3) return new Response('{}', { status: 409 });
      return wavResponse();
    },
  });
  const result = h.client.speak('Занято.');
  await flush();
  h.fireTimer(250);
  await flush();
  h.fireTimer(250);
  await flush();
  await h.finish();
  assert.equal(ttsCalls, 3);
  assert.equal((await result).engine, 'local');
  for (const [code, status] of [['local-unavailable', 503], ['auth-required', 403], ['text-too-long', 400], ['text-too-long', 413]]) {
    const fail = harness({ settings: settings({ provider: 'local' }), fetch: () => new Response('{}', { status }) });
    await assert.rejects(fail.client.speak('Ошибка.'), typedCode(code));
    assert.ok(fail.requests.every((r) => r.url === '/api/tts'));
    assert.equal(fail.requests.filter((r) => r.url === '/api/owl').length, 0);
  }
});

test('local: nine consecutive 409 answers busy and never falls back', async () => {
  const h = harness({
    settings: settings({ provider: 'local' }),
    fetch: () => new Response('{}', { status: 409 }),
  });
  const rejection = assert.rejects(h.client.speak('Очередь.'), typedCode('local-busy'));
  for (let i = 0; i < 8; i += 1) {
    await flush();
    if (h.timers.size) h.fireTimer(250);
    await flush();
  }
  await rejection;
  assert.ok(h.requests.every((r) => r.url === '/api/tts'));
});

test('local: mpeg from /api/tts is invalid-audio', async () => {
  const h = harness({
    settings: settings({ provider: 'local' }),
    play: localPlayThrough,
    fetch: () => new Response(minimalWavBody(), {
      status: 200,
      headers: { 'content-type': 'audio/mpeg' },
    }),
  });
  await assert.rejects(h.client.speak('Неверный тип.'), typedCode('invalid-audio'));
  assert.equal(h.requests.length, 1);
  assert.equal(h.audio.length, 0);
  assert.equal(h.created.length, 0);
});

test('local: cancel during fetch aborts the request', async () => {
  const pending = deferred();
  const h = harness({
    settings: settings({ provider: 'local' }),
    fetch: (_url, init) => {
      assert.equal(init.signal.aborted, false);
      return pending.promise;
    },
  });
  const result = h.client.speak('Прервать.');
  await flush();
  h.client.cancel();
  await flush();
  assert.equal((await result).status, 'canceled');
  assert.equal(h.requests.length, 1);
  assert.equal(h.requests[0].init.signal.aborted, true);
  pending.resolve(wavResponse());
  await flush();
  assert.equal(h.audio.length, 0);
});

test('local: cancel during 409 wait stops retries', async () => {
  let calls = 0;
  const h = harness({
    settings: settings({ provider: 'local' }),
    fetch: () => {
      calls += 1;
      return new Response('{}', { status: 409 });
    },
  });
  const result = h.client.speak('Очередь.');
  await flush();
  h.client.cancel();
  await flush();
  assert.equal((await result).status, 'canceled');
  assert.equal(calls, 1);
  assert.equal(h.timers.size, 0);
});

test('local: unknown status becomes network', async () => {
  const h = harness({
    settings: settings({ provider: 'local' }),
    fetch: () => new Response('{}', { status: 502 }),
  });
  await assert.rejects(h.client.speak('Сеть.'), typedCode('network'));
  assert.equal(h.requests.length, 1);
  assert.equal(h.audio.length, 0);
});

test('local failure does not ask a second URL', async () => {
  const h = harness({
    settings: settings({ provider: 'local' }),
    fetch: () => new Response('{}', { status: 503 }),
  });
  await assert.rejects(h.client.speak('Нет голоса.'), typedCode('local-unavailable'));
  assert.equal(h.requests.length, 1);
});
