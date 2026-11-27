import { createChatsTtsClient } from './chats-tts-client.mjs';

/** Adapt bounded recorded speech to the production call controller without owning its microphone. */
export function createChatsVoiceIntegration(options = {}) {
  const request = options.fetch || globalThis.fetch?.bind(globalThis);
  let epoch = 0;
  let disposed = false;
  let playback = { state: 'idle', engine: 'off' };
  const client = createChatsTtsClient({
    ...options,
    fetch: request,
    getSettings: options.getSettings || (async ({ signal } = {}) => {
      const token = options.getToken?.();
      if (!token) throw Object.assign(new Error('settings-auth'), { code: 'settings-auth' });
      const response = await request('/api/owl', {
        method: 'POST', cache: 'no-store', signal,
        headers: { 'content-type': 'application/json', 'x-loops-token': token },
        body: JSON.stringify({ op: 'status' }),
      });
      if (!response.ok) {
        const code = [401, 403].includes(response.status) ? 'settings-auth' : 'settings-http';
        throw Object.assign(new Error(code), { code });
      }
      const body = await response.json();
      if (body?.ok !== true || !body.owl?.voice || typeof body.owl?.eleven?.configured !== 'boolean') {
        throw Object.assign(new Error('settings-invalid'), { code: 'settings-invalid' });
      }
      const settings = { voice: { ...body.owl.voice }, eleven: { configured: body.owl.eleven.configured } };
      if (options.getVolume) settings.voice.volume = options.getVolume();
      return settings;
    }),
    onPlayback(event) {
      playback = { ...event };
      try { options.onPlayback?.(playback); } catch {}
    },
  });

  class ChatsSpeechRequest {
    constructor(text) { this.text = String(text || ''); this.lang = 'ru-RU'; }
  }
  function cancel() {
    epoch += 1;
    client.cancel();
  }
  const synthesis = {
    speak(utterance) {
      if (disposed) throw Object.assign(new Error('disposed'), { code: 'disposed' });
      cancel();
      const ownEpoch = epoch;
      Promise.resolve().then(() => {
        if (disposed || ownEpoch !== epoch) return { status: 'canceled' };
        return client.speak(utterance.text, { language: /^en\b/i.test(utterance.lang) ? 'en' : 'ru' });
      }).then(result => {
        if (!disposed && ownEpoch === epoch && result.status !== 'canceled') utterance.onend?.();
      }, error => {
        if (!disposed && ownEpoch === epoch) utterance.onerror?.({ error: error?.code || 'speech-failed' });
      });
    },
    cancel,
  };
  return {
    synthesis,
    Utterance: ChatsSpeechRequest,
    get playback() { return { ...playback }; },
    speak(text, details) { cancel(); return client.speak(text, details); },
    cancel,
    dispose() { if (!disposed) { disposed = true; cancel(); client.dispose(); } },
  };
}

/** Public error copy deliberately excludes provider response bodies and credentials. */
export function chatsVoiceErrorText(code, language = 'ru') {
  const en = language === 'en';
  if (/auth|token/.test(code || '')) return en ? 'Voice authorization failed. Check the connection in settings.' : 'Нет доступа к озвучке. Проверьте подключение в настройках.';
  if (/quota|daily-limit|limit-exceeded/.test(code || '')) return en ? 'Voice limit reached. The reply remains in the chat.' : 'Лимит озвучки исчерпан. Ответ сохранён в чате.';
  if (code === 'local-unavailable') return en ? 'The local voice is not installed on this computer. The reply remains in the chat.' : 'Локальный голос не установлен на этом компьютере. Ответ сохранён в чате.';
  if (code === 'local-busy') return en ? 'The local voice is busy with another playback. The reply remains in the chat.' : 'Локальный голос занят другой озвучкой. Ответ сохранён в чате.';
  if (/no-key|not-configured/.test(code || '')) return en ? 'Connect ElevenLabs in voice settings.' : 'Подключите ElevenLabs в настройках голоса.';
  if (/eleven-voice/.test(code || '')) return en ? 'The selected ElevenLabs voice is unavailable.' : 'Выбранный голос ElevenLabs недоступен.';
  if (/timeout/.test(code || '')) return en ? 'Voice timed out. Playback stopped; start the call again to continue.' : 'Озвучка не ответила вовремя и остановлена. Чтобы продолжить, начните звонок снова.';
  if (/too-long|too-many|text-limit/.test(code || '')) return en ? 'The reply is too long for one playback. Select a shorter part.' : 'Ответ слишком длинный для одной озвучки. Выберите короткий фрагмент.';
  if (/not-allowed|playback-blocked|autoplay-blocked/.test(code || '')) return en ? 'Audio is blocked. Allow sound and try again.' : 'Браузер заблокировал звук. Разрешите его и повторите.';
  return en ? 'Could not play the reply. Check voice settings and the connection. Browser voice was not substituted.' : 'Не удалось озвучить ответ. Проверьте настройки голоса и соединение. Голос браузера не подставлялся.';
}

export function chatsVoicePlaybackText(playback, language = 'ru') {
  const en = language === 'en';
  if (playback?.state === 'error') return chatsVoiceErrorText(playback.code, language);
  if (playback?.state === 'preparing' && playback?.engine === 'off') return en ? 'Checking voice settings…' : 'Проверяю настройки голоса…';
  const engine = playback?.engine === 'local'
    ? (en ? 'local voice' : 'локальный голос')
    : playback?.engine === 'browser'
      ? (en ? 'browser voice' : 'голос браузера')
      : 'ElevenLabs';
  if (playback?.state === 'preparing') return en ? `Preparing ${engine}…` : `Готовлю ${engine}…`;
  if (playback?.state === 'playing') return en ? `Speaking · ${engine}` : `Говорю · ${engine}`;
  return '';
}
