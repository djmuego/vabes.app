/** Browser voice conversation for Chats. Network requests remain with the caller. */

export const CHATS_VOICE_SPEAKING_STOP_WORDS = ['стоп', 'подожди', 'хватит', 'тихо', 'stop', 'wait'];
export const CHATS_VOICE_THINKING_STOP_WORDS = ['стоп', 'отмена', 'подожди', 'stop', 'cancel'];

export function normalizeChatsVoiceSpeechToken(text) {
  return String(text || '')
    .toLocaleLowerCase('ru')
    .replace(/ё/g, 'е')
    .replace(/[^a-z0-9\u0400-\u04ff]+/gi, '');
}

export function normalizeChatsVoiceSpeechPhrase(text) {
  return String(text || '')
    .toLocaleLowerCase('ru')
    .replace(/ё/g, 'е')
    .replace(/[^a-z0-9\u0400-\u04ff\s]+/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function spokenContainsHeard(spokenNorm, heardNorm) {
  if (!heardNorm) return true;
  if (!spokenNorm) return false;
  return spokenNorm.includes(heardNorm);
}

export function chatsVoiceLeadingStopWord(transcript, words) {
  const phrase = normalizeChatsVoiceSpeechPhrase(transcript);
  if (!phrase) return null;
  const first = phrase.split(/\s+/)[0];
  for (const word of words) {
    const w = normalizeChatsVoiceSpeechToken(word);
    if (first === w) return word;
  }
  return null;
}

export function isChatsOwnerBargeSpeech(transcript, spokenText, { stopWords = CHATS_VOICE_SPEAKING_STOP_WORDS } = {}) {
  const heard = String(transcript || '').trim();
  if (!heard) return false;
  const spokenNorm = normalizeChatsVoiceSpeechToken(spokenText);
  const heardNorm = normalizeChatsVoiceSpeechToken(heard);
  if (spokenContainsHeard(spokenNorm, heardNorm)) return false;
  const stop = chatsVoiceLeadingStopWord(heard, stopWords);
  if (stop && !spokenContainsHeard(spokenNorm, normalizeChatsVoiceSpeechToken(stop))) return true;
  const wordCount = normalizeChatsVoiceSpeechPhrase(heard).split(/\s+/).filter(Boolean).length;
  if (wordCount >= 2 || heardNorm.length >= 8) return true;
  return false;
}

export function isChatsThinkingStopSpeech(transcript) {
  return !!chatsVoiceLeadingStopWord(transcript, CHATS_VOICE_THINKING_STOP_WORDS);
}

/** Match a spoken call-sign only at the start of an utterance. */
export function parseChatsWakeCommand(transcript, wakeNames) {
  const heard = String(transcript || '').trim().replace(/^(?:эй|hey|привет|hello)[\s,.!?:;—-]+/iu, '');
  const aliases = [...new Set((Array.isArray(wakeNames) ? wakeNames : [])
    .map((name) => String(name || '').trim().toLocaleLowerCase())
    .filter(Boolean))].sort((a, b) => b.length - a.length);
  for (const wakeName of aliases) {
    if (heard.slice(0, wakeName.length).toLocaleLowerCase() !== wakeName) continue;
    const suffix = heard.slice(wakeName.length);
    if (suffix && !/^[\s,.!?:;—-]/u.test(suffix)) continue;
    let command = suffix.replace(/^[\s,.!?:;—-]+/u, '').trim();
    const repeated = command.replace(/[\s,.!?:;—-]+$/u, '').toLocaleLowerCase();
    if (aliases.includes(repeated)) command = '';
    return { wakeName, command };
  }
  return null;
}

let activeMicrophoneOwner = null;

function resolveBargeInMode(raw) {
  if (raw === 'off' || raw === 'tap') return raw;
  return 'voice';
}

/**
 * @param {{
 *   Recognition?: new () => any,
 *   synthesis?: { speak: (utterance: any) => void, cancel: () => void },
 *   Utterance?: new (text: string) => any,
 *   document?: { hidden?: boolean, addEventListener?: Function, removeEventListener?: Function },
 *   language?: () => string,
 *   onTranscript: (text: string) => string | void | Promise<string | void>,
 *   wakeNames?: string[] | (() => string[]),
 *   onWake?: (match: { wakeName: string, command: string }) => void,
 *   onState?: (state: string, detail?: string) => void,
 *   onMicrophoneReady?: (detail: { generation: number }) => void,
 *   onVoiceLatency?: (stage: string) => void,
 *   setTimer?: (callback: () => void, delay: number) => any,
 *   clearTimer?: (timer: any) => void,
 *   bargeIn?: 'voice' | 'tap' | 'off' | (() => 'voice' | 'tap' | 'off'),
 * }} options
 */
export function createChatsVoiceController(options) {
  if (typeof options?.onTranscript !== 'function') {
    throw new TypeError('onTranscript is required');
  }
  const Recognition = options.Recognition;
  const synthesis = options.synthesis;
  const Utterance = options.Utterance;
  const document = options.document;
  const setTimer = options.setTimer || setTimeout;
  const clearTimer = options.clearTimer || clearTimeout;
  const supported = !!(Recognition && synthesis?.speak && synthesis?.cancel && Utterance);
  let state = supported ? 'idle' : 'unsupported';
  let active = false;
  let disposed = false;
  let recognition = null;
  let utterance = null;
  let retryTimer = null;
  let generation = 0;
  let speechGeneration = 0;
  let micMuted = false;
  let wakeOnly = false;
  let continueAfterTranscript = false;
  let currentSpokenText = '';
  let suppressSpeakForEpoch = null;
  let bargeCancelDone = false;

  function bargeInMode() {
    const raw = typeof options.bargeIn === 'function' ? options.bargeIn() : options.bargeIn;
    return resolveBargeInMode(raw);
  }

  const api = {
    get state() { return state; },
    get active() { return active; },
    get supported() { return supported; },
    get micMuted() { return micMuted; },
    get wakeOnly() { return wakeOnly; },
    get bargeIn() { return bargeInMode(); },
    get generation() { return generation; },
    start,
    stop,
    speak,
    interrupt,
    takeReplySpeechAllowed,
    setMicMuted,
    dispose,
  };

  function takeReplySpeechAllowed() {
    if (suppressSpeakForEpoch == null) return true;
    suppressSpeakForEpoch = null;
    return false;
  }

  function notify(next, detail) {
    state = next;
    try { options.onState?.(next, detail); } catch {}
  }

  function language() {
    return options.language?.() === 'en' ? 'en-US' : 'ru-RU';
  }

  function releaseMicrophone() {
    if (activeMicrophoneOwner === api) activeMicrophoneOwner = null;
  }

  function clearRetry() {
    if (retryTimer == null) return;
    clearTimer(retryTimer);
    retryTimer = null;
  }

  function endRecognition() {
    const current = recognition;
    recognition = null;
    if (!current) return;
    current.onstart = null;
    current.onresult = null;
    current.onerror = null;
    current.onend = null;
    try { current.abort?.(); } catch {}
  }

  function fail(code) {
    generation += 1;
    speechGeneration += 1;
    active = false;
    clearRetry();
    endRecognition();
    try { synthesis?.cancel(); } catch {}
    utterance = null;
    currentSpokenText = '';
    suppressSpeakForEpoch = null;
    releaseMicrophone();
    notify('error', String(code || 'voice-error'));
  }

  function cancelSpeechOnce() {
    if (bargeCancelDone) return;
    bargeCancelDone = true;
    speechGeneration += 1;
    utterance = null;
    try { synthesis?.cancel(); } catch {}
  }

  function transcriptFromEvent(event) {
    const parts = [];
    const results = event?.results || [];
    for (let i = Number(event?.resultIndex) || 0; i < results.length; i += 1) {
      const piece = String(results[i]?.[0]?.transcript || '').trim();
      if (!piece) continue;
      parts.push({ text: piece, final: !!results[i]?.isFinal });
    }
    return parts;
  }

  function deliverTranscript(epoch, transcript) {
    transcript = String(transcript || '').replace(/\s+/g, ' ').trim();
    if (!transcript) return;
    let request = transcript;
    if (wakeOnly) {
      const names = typeof options.wakeNames === 'function' ? options.wakeNames() : options.wakeNames;
      const match = parseChatsWakeCommand(transcript, names);
      if (!match) {
        notify('wake-listening');
        clearRetry();
        retryTimer = setTimer(() => { retryTimer = null; armRecognition(epoch); }, 200);
        return;
      }
      wakeOnly = false;
      try { options.onWake?.(match); } catch { fail('wake-route-failed'); return; }
      request = match.command;
      if (!request) {
        speak(language() === 'en-US' ? 'Listening.' : 'Слушаю.');
        return;
      }
    }
    const replyEpoch = epoch;
    try { options.onVoiceLatency?.('recognitionFinal'); } catch {}
    notify('thinking');
    if (bargeInMode() === 'voice' && !micMuted) armRecognition(epoch, { thinkingStop: true });
    Promise.resolve()
      .then(() => options.onTranscript(request))
      .then((reply) => {
        if (!active || replyEpoch !== generation) {
          if (replyEpoch !== generation && suppressSpeakForEpoch === replyEpoch) suppressSpeakForEpoch = null;
          return;
        }
        if (suppressSpeakForEpoch === replyEpoch) {
          suppressSpeakForEpoch = null;
          notify('listening');
          if (!micMuted) armRecognition(generation);
          return;
        }
        if (typeof reply === 'string') speak(reply);
        else if (continueAfterTranscript) {
          notify('listening');
          clearRetry();
          retryTimer = setTimer(() => { retryTimer = null; armRecognition(generation); }, 250);
        }
      })
      .catch(() => {
        if (active && replyEpoch === generation) fail('reply-failed');
      });
  }

  function armRecognition(epoch, { thinkingStop = false } = {}) {
    if (!active || disposed || epoch !== generation || document?.hidden || recognition || micMuted) return;
    const mode = bargeInMode();
    const bargeListen = mode === 'voice' && (state === 'speaking' || thinkingStop);
    let rec;
    try { rec = new Recognition(); } catch { fail('recognition-unavailable'); return; }
    recognition = rec;
    rec.lang = language();
    rec.continuous = false;
    rec.interimResults = bargeListen;
    rec.maxAlternatives = 1;
    let captured = false;
    rec.onstart = () => {
      if (!active || disposed || epoch !== generation || recognition !== rec || micMuted || document?.hidden) return;
      try { options.onMicrophoneReady?.({ generation: epoch }); } catch {}
    };
    rec.onresult = (event) => {
      if (captured || !active || epoch !== generation || recognition !== rec) return;
      const chunks = transcriptFromEvent(event);
      for (const chunk of chunks) {
        const { text, final } = chunk;
        if (!text) continue;

        if (thinkingStop && state === 'thinking') {
          if (!isChatsThinkingStopSpeech(text)) continue;
          captured = true;
          endRecognition();
          suppressSpeakForEpoch = epoch;
          generation += 1;
          notify('listening');
          if (!micMuted) armRecognition(generation);
          return;
        }

        if (state === 'speaking' && mode === 'voice' && isChatsOwnerBargeSpeech(text, currentSpokenText)) {
          cancelSpeechOnce();
          notify('listening');
          if (final) {
            captured = true;
            endRecognition();
            deliverTranscript(epoch, text);
          }
          continue;
        }

        if (!final) continue;
        captured = true;
        endRecognition();
        deliverTranscript(epoch, text);
        return;
      }
    };
    rec.onerror = (event) => {
      if (!active || epoch !== generation || recognition !== rec) return;
      const code = String(event?.error || 'recognition-error');
      if (code === 'no-speech' || code === 'aborted') return;
      fail(code);
    };
    rec.onend = () => {
      if (recognition === rec) recognition = null;
      if (!active || captured || epoch !== generation) return;
      if (!['listening', 'wake-listening', 'speaking', 'thinking'].includes(state)) return;
      clearRetry();
      retryTimer = setTimer(() => {
        retryTimer = null;
        if (state === 'thinking' && bargeInMode() === 'voice') armRecognition(epoch, { thinkingStop: true });
        else if (state === 'speaking' && bargeInMode() === 'voice') armRecognition(epoch);
        else if (['listening', 'wake-listening'].includes(state)) armRecognition(epoch);
      }, 300);
    };
    try {
      rec.start();
      if (state !== 'speaking' && state !== 'thinking') notify(wakeOnly ? 'wake-listening' : 'listening');
    } catch {
      fail('recognition-start-failed');
    }
  }

  /** Call only from a direct user gesture. */
  function start({ wakeOnly: startWakeOnly = false, continueAfterTranscript: repeat = false } = {}) {
    if (disposed) return { ok: false, error: 'disposed' };
    if (!supported) return { ok: false, error: 'unsupported' };
    if (active) return { ok: false, error: 'already-active' };
    if (activeMicrophoneOwner && activeMicrophoneOwner !== api) {
      return { ok: false, error: 'microphone-in-use' };
    }
    if (document?.hidden) return { ok: false, error: 'page-hidden' };
    activeMicrophoneOwner = api;
    active = true;
    micMuted = false;
    wakeOnly = !!startWakeOnly;
    continueAfterTranscript = !!repeat;
    suppressSpeakForEpoch = null;
    currentSpokenText = '';
    generation += 1;
    armRecognition(generation);
    return active ? { ok: true } : { ok: false, error: 'recognition-start-failed' };
  }

  function stop() {
    if (!active && state !== 'error') return { ok: true };
    active = false;
    micMuted = false;
    wakeOnly = false;
    continueAfterTranscript = false;
    generation += 1;
    speechGeneration += 1;
    clearRetry();
    endRecognition();
    try { synthesis?.cancel(); } catch {}
    utterance = null;
    currentSpokenText = '';
    suppressSpeakForEpoch = null;
    releaseMicrophone();
    notify(supported ? 'idle' : 'unsupported');
    return { ok: true };
  }

  function setMicMuted(value) {
    micMuted = !!value;
    if (!active) return { ok: true, muted: micMuted };
    if (micMuted) {
      clearRetry();
      endRecognition();
      // Preserve the playback/thinking phase while toggling the microphone.
      if (!utterance && state !== 'thinking') notify('mic-off');
    } else if (!utterance && state !== 'thinking') {
      armRecognition(generation);
    }
    return { ok: true, muted: micMuted };
  }

  /** Speak an assistant reply and resume listening after it ends. */
  function speak(text) {
    if (!active || disposed) return { ok: false, error: 'session-off' };
    const message = String(text || '').trim();
    if (!message) {
      armRecognition(generation);
      return { ok: true, spoken: false };
    }
    clearRetry();
    currentSpokenText = message;
    bargeCancelDone = false;
    const keepListening = bargeInMode() === 'voice' && !micMuted;
    if (!keepListening) endRecognition();
    speechGeneration += 1;
    const currentSpeech = speechGeneration;
    try { synthesis.cancel(); } catch {}
    let next;
    try { next = new Utterance(message); } catch { fail('speech-unavailable'); return { ok: false, error: 'speech-unavailable' }; }
    next.lang = language();
    utterance = next;
    next.onend = () => {
      if (!active || utterance !== next || currentSpeech !== speechGeneration) return;
      utterance = null;
      currentSpokenText = '';
      if (!micMuted) {
        notify('listening');
        armRecognition(generation);
      } else notify('mic-off');
    };
    next.onerror = (event) => {
      if (active && utterance === next && currentSpeech === speechGeneration) fail(event?.error || 'speech-failed');
    };
    try {
      notify('speaking');
      if (keepListening) {
        if (recognition) endRecognition();
        armRecognition(generation);
      }
      if (!active || utterance !== next || currentSpeech !== speechGeneration) return { ok: false, error: 'session-off' };
      synthesis.speak(next);
      return { ok: true, spoken: true };
    } catch {
      fail('speech-failed');
      return { ok: false, error: 'speech-failed' };
    }
  }

  /** Explicit barge-in: cancel speech or a pending reply, then listen. */
  function interrupt() {
    if (!active) return { ok: false, error: 'not-active' };
    if (state === 'thinking') {
      endRecognition();
      clearRetry();
      generation += 1;
      notify('listening');
      if (!micMuted) armRecognition(generation);
      return { ok: true };
    }
    if (state !== 'speaking') return { ok: false, error: 'not-speaking' };
    cancelSpeechOnce();
    notify('listening');
    if (micMuted) notify('mic-off');
    else if (!recognition) armRecognition(generation);
    return { ok: true };
  }

  function onHidden() {
    if (document?.hidden) stop();
  }

  function dispose() {
    if (disposed) return;
    stop();
    disposed = true;
    document?.removeEventListener?.('visibilitychange', onHidden);
    document?.removeEventListener?.('pagehide', stop);
  }

  document?.addEventListener?.('visibilitychange', onHidden);
  document?.addEventListener?.('pagehide', stop);
  return api;
}