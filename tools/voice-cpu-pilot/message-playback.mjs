import { createLocalPlayback, createLocalTransport, localPlaybackErrorText } from './client.mjs';

const fail = code => Object.assign(new Error(code), { code });
const providers = new Set(['local', 'elevenlabs', 'off']);

/** Message-only selection. A failed request never changes the selected provider. */
export function createMessagePlayback({ fetch: request = globalThis.fetch?.bind(globalThis),
  getToken = () => '', createElevenClient, Audio, URL, onPlayback = () => {} } = {}) {
  let selected = 'local', active = null, eleven = null, disposed = false;
  let playback = { state: 'idle', engine: 'local' };
  const publish = event => { playback = { ...event }; try { onPlayback(playback); } catch {} };
  const observe = engine => event => {
    if (active?.provider === engine) publish({ ...event, engine });
  };
  const local = createLocalPlayback({
    synthesize: createLocalTransport({ fetch: request, getToken }), Audio, URL,
    onPlayback: observe('local'),
  });

  async function reserveSettings({ signal } = {}) {
    const token = await getToken();
    if (signal?.aborted) throw fail('disposed');
    if (!token) throw fail('settings-auth');
    const response = await request('/api/owl', { method: 'POST', cache: 'no-store', signal,
      headers: { 'content-type': 'application/json', 'x-loops-token': token },
      body: JSON.stringify({ op: 'status' }) });
    if (!response.ok) throw fail([401, 403].includes(response.status) ? 'settings-auth' : 'settings-http');
    const body = await response.json();
    if (signal?.aborted) throw fail('disposed');
    if (body?.ok !== true || !body.owl?.voice || typeof body.owl?.eleven?.configured !== 'boolean') throw fail('settings-invalid');
    if (!body.owl.eleven.configured) throw fail('no-key');
    // The existing server refuses paid TTS when its persisted mode is off/browser.
    // Keep that gate; selection here neither writes settings nor bypasses it.
    if (!['auto', 'elevenlabs'].includes(body.owl.voice.provider)) throw fail('provider-browser');
    return { voice: { ...body.owl.voice, provider: 'elevenlabs', speakReplies: true }, eleven: { configured: true } };
  }

  function reserve() {
    if (!eleven) {
      if (typeof createElevenClient !== 'function') throw fail('message-reserve-unavailable');
      eleven = createElevenClient({ fetch: request, getToken, getSettings: reserveSettings,
        Audio, URL, onPlayback: observe('elevenlabs') });
    }
    return eleven;
  }
  function cancel() {
    const session = active;
    active = null;
    session?.client.cancel();
    publish({ state: 'idle', engine: selected });
  }
  return {
    selectProvider(provider) {
      if (disposed) throw fail('disposed');
      if (!providers.has(provider)) throw fail('message-invalid-provider');
      cancel(); selected = provider; publish({ state: 'idle', engine: selected });
      return selected;
    },
    get provider() { return selected; },
    get playback() { return { ...playback }; },
    async speak(text, { language = 'ru' } = {}) {
      cancel();
      if (disposed) throw fail('disposed');
      if (selected === 'off') return { status: 'silent', engine: 'off' };
      const session = { provider: selected, client: selected === 'local' ? local : reserve() };
      active = session;
      try { return await session.client.speak(text, { language }); }
      finally { if (active === session) active = null; }
    },
    cancel,
    dispose() { if (!disposed) { disposed = true; cancel(); local.dispose(); eleven?.dispose(); } },
  };
}

/** Bounded message-specific copy, with no provider payloads or call instructions. */
export function messagePlaybackErrorText(code) {
  if (code?.startsWith('local-')) return localPlaybackErrorText(code);
  if (/auth|token/.test(code || '')) return 'Нет доступа к озвучке. Проверьте подключение в настройках.';
  if (code === 'no-key') return 'Для озвучки через ElevenLabs подключите его в настройках голоса.';
  if (code === 'provider-browser') return 'Для озвучки через ElevenLabs выберите его в настройках голоса.';
  if (/quota|limit/.test(code || '')) return 'Лимит ElevenLabs исчерпан. Текст сообщения сохранён.';
  if (code === 'autoplay-blocked') return localPlaybackErrorText(code);
  if (/timeout/.test(code || '')) return 'Озвучка не ответила вовремя. Нажмите кнопку, чтобы повторить.';
  return 'Озвучка выбранным движком недоступна. Проверьте настройки голоса.';
}
