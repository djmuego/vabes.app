/** W89-LIVE owl-chat bridge — offline session owner, continuous turns, barge-in. */

import { createVoiceLiveController } from './voice-live-controller.mjs';

const PERMISSION_RECOGNITION_ERRORS = new Set(['not-allowed', 'service-not-allowed']);

/**
 * @param {{
 *   state: object,
 *   mic?: { classList?: { add: (c: string) => void, remove: (c: string) => void } },
 *   stopSpeaking?: () => void,
 *   stopWake?: () => void,
 *   submit: (text: string) => void | Promise<void>,
 *   renderChrome?: () => void,
 *   lang?: () => string,
 *   SpeechRecognition?: typeof globalThis.SpeechRecognition,
 * }} deps
 */
export function createOwlChatVoiceLiveBridge(deps) {
  const SR = deps.SpeechRecognition;
  let pendingTurnId = null;

  const ctrl = createVoiceLiveController({
    onRelease: () => stopLiveRecognition(),
  });

  function isLiveSession() {
    return ctrl.state !== 'off' && ctrl.state !== 'error';
  }

  function stopLiveRecognition() {
    try {
      deps.state.liveRec?.abort?.();
    } catch {}
    try {
      deps.state.liveRec?.stop?.();
    } catch {}
    deps.state.liveRec = null;
    deps.state.liveListening = false;
  }

  function clearLiveUiSession() {
    stopLiveRecognition();
    deps.mic?.classList?.remove('vow-live-session');
    pendingTurnId = null;
  }

  /** Idempotent stop/release for explicit stop, document teardown, and permission errors. */
  function releaseLiveSession() {
    clearLiveUiSession();
    if (ctrl.state !== 'off') {
      ctrl.stopConversation();
    }
    deps.renderChrome?.();
    return { ok: true };
  }

  function setRecoverableLiveError(code) {
    deps.state.liveSessionError = {
      code: String(code || 'error'),
      recoverable: true,
    };
    deps.state.liveSessionBlocked = true;
  }

  function clearRecoverableLiveError() {
    deps.state.liveSessionError = null;
    deps.state.liveSessionBlocked = false;
  }

  function handleRecognitionError(event) {
    const code = String(event?.error ?? '');
    if (!PERMISSION_RECOGNITION_ERRORS.has(code)) return;
    setRecoverableLiveError(code);
    ctrl.markError(code);
    clearLiveUiSession();
    deps.renderChrome?.();
  }

  function armContinuousRecognition() {
    if (!SR || !isLiveSession()) return;
    if (deps.state.liveSessionBlocked) return;
    if (deps.state.liveRec) return;
    const rec = new SR();
    const L = deps.lang?.() === 'en' ? 'en-US' : 'ru-RU';
    rec.lang = L;
    rec.continuous = true;
    rec.interimResults = true;
    rec.maxAlternatives = 1;
    rec.onresult = (e) => {
      let finalText = '';
      for (let i = e.resultIndex; i < e.results.length; i += 1) {
        const r = e.results[i];
        if (r.isFinal) finalText += r[0].transcript;
      }
      finalText = finalText.replace(/\s+/g, ' ').trim();
      if (!finalText) return;
      const accept = ctrl.shouldAcceptUserTranscript(finalText);
      if (!accept.ok) {
        if (accept.reason === 'assistant-speaking') {
          ctrl.interruptAssistant();
          deps.stopSpeaking?.();
        }
        return;
      }
      const turn = ctrl.beginOwnerTurn();
      if (!turn.ok) return;
      pendingTurnId = turn.turnId;
      ctrl.markThinking(turn.turnId);
      void deps.submit(finalText);
    };
    rec.onerror = (ev) => handleRecognitionError(ev);
    rec.onend = () => {
      deps.state.liveRec = null;
      deps.state.liveListening = false;
      if (deps.state.liveSessionBlocked || ctrl.state === 'error') return;
      if (isLiveSession()) {
        setTimeout(armContinuousRecognition, 250);
      }
    };
    try {
      rec.start();
      deps.state.liveRec = rec;
      deps.state.liveListening = true;
    } catch {
      deps.state.liveRec = null;
    }
  }

  function startLiveConversation() {
    if (!SR) return { ok: false, error: 'no-speech-recognition' };
    if (isLiveSession()) return { ok: false, error: 'already-active' };
    clearRecoverableLiveError();
    deps.stopSpeaking?.();
    deps.stopWake?.();
    const started = ctrl.startConversation();
    if (!started.ok) return started;
    ctrl.markConnected();
    armContinuousRecognition();
    deps.mic?.classList?.add('vow-live-session');
    deps.renderChrome?.();
    return { ok: true };
  }

  function stopLiveConversation() {
    clearRecoverableLiveError();
    return releaseLiveSession();
  }

  /**
   * Explicit gestures: Alt+click starts live session; Shift+click stops it.
   * @param {MouseEvent | { altKey?: boolean, shiftKey?: boolean } | undefined} ev
   */
  function handleMicClick(ev) {
    if (ev?.altKey && !isLiveSession()) {
      return startLiveConversation();
    }
    if (ev?.shiftKey && (isLiveSession() || ctrl.state === 'error')) {
      return stopLiveConversation();
    }
    if (isLiveSession() && ctrl.state === 'speaking') {
      ctrl.interruptAssistant();
      deps.stopSpeaking?.();
      return { ok: true, bargeIn: true };
    }
    return null;
  }

  function assistantPlaybackStarted() {
    if (!pendingTurnId) return { ok: false, error: 'no-pending-turn' };
    const generation = ctrl.playbackGeneration;
    return ctrl.enqueueAssistantAudio({
      turnId: pendingTurnId,
      chunkId: 'assistant-tts',
      generation,
      cancel: () => deps.stopSpeaking?.(),
    });
  }

  function assistantPlaybackFinished() {
    if (!pendingTurnId) return { ok: false, error: 'no-pending-turn' };
    const turnId = pendingTurnId;
    pendingTurnId = null;
    return ctrl.completeTurn(turnId);
  }

  const bridge = {
    ctrl,
    isLiveSession,
    startLiveConversation,
    stopLiveConversation,
    releaseLiveSession,
    handleMicClick,
    assistantPlaybackStarted,
    assistantPlaybackFinished,
    stopLiveRecognition,
  };

  return bridge;
}

/**
 * Wire hidden-tab and pagehide teardown to idempotent live-session release.
 * @param {ReturnType<typeof createOwlChatVoiceLiveBridge>} bridge
 * @param {{ addEventListener?: Function, visibilityState?: string }} doc
 */
export function attachOwlChatVoiceLiveDocumentLifecycle(bridge, doc) {
  if (!doc?.addEventListener || bridge._documentLifecycleAttached) return bridge;
  bridge._documentLifecycleAttached = true;
  const onTeardown = () => {
    if (bridge.isLiveSession() || bridge.ctrl.state === 'error') {
      bridge.releaseLiveSession();
    }
  };
  doc.addEventListener('visibilitychange', () => {
    if (doc.visibilityState !== 'visible') onTeardown();
  });
  doc.addEventListener('pagehide', onTeardown);
  return bridge;
}

/** @param {string} owlChatSource */
export function assertOwlChatVoiceLiveSource(owlChatSource) {
  const src = String(owlChatSource || '');
  if (!src.includes('createOwlChatVoiceLiveBridge')) {
    throw new Error('owl-chat must wire W89-LIVE via createOwlChatVoiceLiveBridge');
  }
  if (!src.includes('ensureLiveBridge')) {
    throw new Error('owl-chat must call ensureLiveBridge on load');
  }
  if (!src.includes('attachOwlChatVoiceLiveDocumentLifecycle')) {
    throw new Error('owl-chat must attach W89-LIVE document lifecycle on bridge create');
  }
  if (!src.includes('assistantPlaybackStarted')) {
    throw new Error('owl-chat speak path must notify assistantPlaybackStarted');
  }
}
