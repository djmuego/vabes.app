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

  async function request(body, opts) {
    const ctl = new AbortController();
    const ms = Number(opts?.timeout);
    const t = Number.isFinite(ms) && ms > 0 ? setTimeout(() => ctl.abort(), ms) : null;
    try {
      const r = await fetch('/api/owl', {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-loops-token': token() },
        body: JSON.stringify({ lang: lang(), ...body }),
        signal: opts?.signal || ctl.signal,
        cache: 'no-store',
      });
      return await r.json();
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
