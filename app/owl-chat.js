/* Vabes owl slide-out chat removed (W175). Shim: /api/owl + navigate to Чаты; voice bind strings kept for embed parity. */
(() => {
  'use strict';
  if (globalThis.VabesOwlChat) return;
  const doc = document;
  const lang = () => (doc.documentElement.lang === 'en' ? 'en' : 'ru');
  const token = () => {
    try {
      return typeof TOKEN === 'string' ? TOKEN : '';
    } catch {
      return '';
    }
  };
  const state = { audio: null, browserUtterance: null };

  function goChats() {
    try {
      if (typeof setSec === 'function') {
        setSec('chats');
        return true;
      }
    } catch {}
    return false;
  }

  const OWL_BODY_LIMIT = 512 * 1024;

  function tooLargeClientMessage(byteLen) {
    const ru = lang() !== 'en';
    const gotKb = Math.ceil(byteLen / 1024);
    const limitKb = OWL_BODY_LIMIT / 1024;
    return ru
      ? `Сообщение слишком большое: ${gotKb} КБ из ${limitKb} КБ. Сократи текст или сожми сессию.`
      : `Message too large: ${gotKb} KB of ${limitKb} KB. Shorten the text or compact the session.`;
  }

  async function parseOwlResponse(r) {
    const status = r.status;
    const ct = String(r.headers.get('content-type') || '').toLowerCase();
    let data = null;
    if (ct.includes('application/json')) {
      try {
        data = await r.json();
      } catch {
        data = null;
      }
    } else {
      try {
        const text = await r.text();
        if (text) data = { ok: false, message: text.slice(0, 500) };
      } catch {}
    }
    if (!r.ok) {
      if (status === 413 || data?.error === 'too-large') {
        const limit = Number(data?.limitBytes) || OWL_BODY_LIMIT;
        const got = Number(data?.gotBytes) || 0;
        return {
          ok: false,
          error: 'too-large',
          status,
          message: data?.message || tooLargeClientMessage(got || limit + 1),
        };
      }
      const reason = data?.message || data?.error || r.statusText || String(status);
      return { ok: false, status, message: 'HTTP ' + status + ': ' + reason };
    }
    return data && typeof data === 'object' ? data : { ok: false, status, message: 'HTTP ' + status };
  }

  async function request(body, opts) {
    const pack = { lang: lang(), ...body };
    const bodyJson = JSON.stringify(pack);
    const byteLen = new TextEncoder().encode(bodyJson).length;
    if (byteLen > OWL_BODY_LIMIT) {
      return { ok: false, error: 'too-large', message: tooLargeClientMessage(byteLen) };
    }
    const ctl = new AbortController();
    const ms = Number(opts?.timeout);
    const t = Number.isFinite(ms) && ms > 0 ? setTimeout(() => ctl.abort(), ms) : null;
    try {
      const r = await fetch('/api/owl', {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-loops-token': token() },
        body: bodyJson,
        signal: opts?.signal || ctl.signal,
        cache: 'no-store',
      });
      return await parseOwlResponse(r);
    } catch (e) {
      if (e?.name === 'AbortError') throw e;
      const ru = lang() !== 'en';
      return { ok: false, message: ru ? 'Нет связи с табло.' : 'No connection to the board.' };
    } finally {
      if (t) clearTimeout(t);
    }
  }

  let liveBridge = null;
  function ensureLiveBridge() {
    if (liveBridge) return liveBridge;
    const VL = globalThis.VabesVoiceLive;
    if (!VL?.createOwlChatVoiceLiveBridge) return null;
    liveBridge = VL.createOwlChatVoiceLiveBridge({
      state,
      mic: { classList: { add() {}, remove() {} } },
      stopSpeaking() {},
      stopWake() {},
      submit() {},
      renderChrome() {},
      lang,
      SpeechRecognition: globalThis.SpeechRecognition || globalThis.webkitSpeechRecognition,
    });
    VL.attachOwlChatVoiceLiveDocumentLifecycle?.(liveBridge, doc);
    return liveBridge;
  }

  function liveVol() {
    return globalThis.VabesLiveSpeechVolume;
  }
  function volume() {
    return 1;
  }
  function talk() {}
  const speechSynthesis = globalThis.speechSynthesis;
  function wireLiveVolumeListener(){const L=liveVol();if(!L?.wireOwlChatLiveVolumeListener)return;L.wireOwlChatLiveVolumeListener(doc,state,{liveVolumeModule:L,getCommittedVolume:volume,talk,speechSynthesis});}

  function wakeNames() {
    return globalThis.VabesOwlWakeNames?.buildOwlChatWakeNames?.(lang()) || [];
  }

  function wakePill() {
    return globalThis.VabesOwlWakeNames?.formatWakeListeningPillShort?.(lang()) || '';
  }

  let drawerSync = null;
  function ensureDrawerSync() {
    if (drawerSync) return drawerSync;
    const D = globalThis.VabesOwlChatDrawer;
    if (!D?.createOwlChatDrawerSync) return null;
    drawerSync = D.createOwlChatDrawerSync({
      doc,
      getPanel: () => null,
      getOpen: () => false,
      resolveShell: () => ({ style: doc.documentElement.style, classList: doc.documentElement.classList }),
    });
    drawerSync.attach?.();
    return drawerSync;
  }
  function syncDrawerLayout() {
    try {
      ensureDrawerSync()?.sync?.();
    } catch {}
  }

  wireLiveVolumeListener();

  globalThis.VabesOwlChat = Object.freeze({
    open: goChats,
    close: () => {},
    toggle: goChats,
    openHub: goChats,
    announce: () => {},
    announcePolicy: () => {},
    speak: async () => {
      try {
        ensureLiveBridge()?.assistantPlaybackStarted?.();
      } catch {}
      try {
        ensureLiveBridge()?.assistantPlaybackFinished?.();
      } catch {}
    },
    stop: () => {},
    refresh: async () => {},
    parseWake: () => null,
    wakeNames,
    syncWake: () => {},
    request,
    get isOpen() {
      return false;
    },
  });
})();
