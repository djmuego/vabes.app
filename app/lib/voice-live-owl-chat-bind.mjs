/** W89-LIVE owl-chat bridge — offline session owner, continuous turns, barge-in. */

import { createVoiceLiveController } from './voice-live-controller.mjs';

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

  function armContinuousRecognition() {
    if (!SR || !isLiveSession()) return;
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
    rec.onerror = () => {};
    rec.onend = () => {
      deps.state.liveRec = null;
      deps.state.liveListening = false;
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
    stopLiveRecognition();
    deps.mic?.classList?.remove('vow-live-session');
    pendingTurnId = null;
    deps.renderChrome?.();
    return ctrl.stopConversation();
  }

  /**
   * Explicit gestures: Alt+click starts live session; Shift+click stops it.
   * @param {MouseEvent | { altKey?: boolean, shiftKey?: boolean } | undefined} ev
   */
  function handleMicClick(ev) {
    if (ev?.altKey && !isLiveSession()) {
      return startLiveConversation();
    }
    if (ev?.shiftKey && isLiveSession()) {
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

  return {
    ctrl,
    isLiveSession,
    startLiveConversation,
    stopLiveConversation,
    handleMicClick,
    assistantPlaybackStarted,
    assistantPlaybackFinished,
    stopLiveRecognition,
  };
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
  if (!src.includes('assistantPlaybackStarted')) {
    throw new Error('owl-chat speak path must notify assistantPlaybackStarted');
  }
}
