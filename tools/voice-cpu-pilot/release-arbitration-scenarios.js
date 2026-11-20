// Browser-only fixtures. Production factories and callbacks remain unmodified.
({ phase, caseName } = {}) => {
  if (phase === 'init') {
    localStorage.setItem('tb6.bell', '1');
    localStorage.setItem('vabes.owl.volume', '0.5');
    globalThis.arbitration = { cues: [], decoded: [], utterances: [], recognitions: [], mediaAttempts: 0 };
    Object.defineProperty(navigator, 'mediaDevices', { configurable: true, value: {
      getUserMedia: async () => { arbitration.mediaAttempts++; throw new Error('local-stt-unsupported'); },
    } });
    globalThis.SpeechRecognition = class {
      constructor() { arbitration.recognitions.push(this); }
      start() { this.started = true; }
      abort() { this.aborted = true; }
    };
    Object.defineProperty(globalThis, 'speechSynthesis', { configurable: true, value: {
      speak(utterance) { utterance.paused = false; arbitration.utterances.push(utterance); utterance.onstart?.(); },
      cancel() { arbitration.utterances.forEach(item => { item.paused = true; }); },
      getVoices: () => [],
    } });
    globalThis.SpeechSynthesisUtterance = class { constructor(text) { this.text = text; } };
    globalThis.AudioContext = class {
      state = 'running'; currentTime = 0; destination = {};
      async resume() { this.state = 'running'; }
      async close() { this.state = 'closed'; }
      async decodeAudioData(data) { const cue = new TextDecoder().decode(data); arbitration.decoded.push(cue); return { cue }; }
      createGain() { return { gain: { setValueAtTime() {} }, connect() {}, disconnect() {} }; }
      createBufferSource() {
        const source = { connect() {}, disconnect() {},
          start() { this.started = true; arbitration.cues.push(this); },
          stop() { this.stopped = true; this.onended?.(); },
        };
        return source;
      }
    };
    globalThis.webkitAudioContext = globalThis.AudioContext;
    return;
  }
  return (async () => {
    const checks = [];
    const check = (name, pass, observed = {}) => checks.push({ name, pass: !!pass, observed });
    const tick = () => new Promise(resolve => setTimeout(resolve, 0));
    const wait = async (predicate, description) => {
      for (let n = 0; n < 300; n++) { if (predicate()) return; await new Promise(resolve => setTimeout(resolve, 10)); }
      throw new Error('Timed out: ' + description);
    };
    const state = () => ({ message: CHAT_MESSAGE_AUDIO?.playback, call: CHATS_TTS_BRIDGE?.playback,
      messageTicket: !!CHAT_MESSAGE_SPEECH, callActive: !!CHATS_VOICE?.active,
      activeLocal: fixtureAudio.filter(item => !item.paused).length,
      activeCall: arbitration.utterances.filter(item => !item.paused).length,
      cueStarts: arbitration.cues.length });
    const sound = globalThis.VabesChatSounds;
    const finishCues = () => arbitration.cues.forEach(cue => { if (!cue.stopped) cue.stop(); });
    let id = 0;
    const cue = prefix => sound?.messageAccepted({ messageId: `${caseName}-${prefix}-${++id}`, accepted: true });
    let release = 0;
    const publishRelease = () => document.dispatchEvent(new CustomEvent('vabes-status-snapshot', { detail: {
      snapshot: { now: Date.now() + ++release, summary: { releasesToday: release } },
      ordinaryReleaseEligible: true, audioOwner: 'browser',
    } }));
    const allCuesSuppressed = label => {
      const before = arbitration.cues.length;
      const message = cue(label);
      const microphone = sound.microphoneReady({ sessionId: `${caseName}-${label}-${++id}`, ready: true });
      publishRelease();
      check(label + ' suppresses send, microphone and release cues', !message.played && !microphone.played && arbitration.cues.length === before,
        { message, microphone, before, after: arbitration.cues.length, ...state() });
    };
    const localButton = () => document.querySelector('#chatsHubHost [data-chat-act="listen"]');
    const playLocal = async (hold = false) => {
      fixtureHold = hold;
      const before = fixtureAudio.length, pending = fixturePending.length;
      localButton().click();
      await wait(() => hold ? fixturePending.length > pending : fixtureAudio.length > before && CHAT_MESSAGE_AUDIO.playback.state === 'playing', 'local speech');
      return hold ? fixturePending.at(-1) : fixtureAudio.at(-1);
    };
    const startCall = async () => {
      const before = arbitration.recognitions.length;
      toggleChatsVoice('call');
      await wait(() => CHATS_VOICE?.active && arbitration.recognitions.length > before, 'real call controller');
      arbitration.recognitions.at(-1).onstart?.();
      CHATS_VOICE.speak('Fixture conversation bridge reply.');
      await wait(() => CHATS_TTS_BRIDGE.playback.state === 'playing', 'conversation bridge playing');
      return arbitration.utterances.at(-1);
    };
    try {
      check('actual message and conversation factories available', typeof getChatMessageAudio === 'function' && typeof getChatsTtsBridge === 'function');
      if (caseName === 'adapter-source') {
        check('release event adapter mounted', !!sound, { present: !!sound });
        const before = arbitration.cues.length;
        toggleChatsVoice('call');
        await wait(() => arbitration.recognitions.length > 0, 'recognizer start');
        check('microphone is silent before actual readiness', arbitration.cues.length === before);
        arbitration.recognitions.at(-1).onstart?.();
        await tick();
        check('actual microphone readiness produces one event cue', arbitration.cues.length === before + 1,
          { before, after: arbitration.cues.length, adapterPresent: !!sound });
        endChatsCall(); finishCues();
        return checks;
      }
      if (caseName === 'bridge-navigation') {
        const identity = chatsVoiceChatIdentity();
        const utterance = await startCall();
        const late = { start: utterance.onstart, end: utterance.onend, error: utterance.onerror };
        location.hash = 'settings';
        await wait(() => SEC === 'settings', 'settings navigation');
        check('navigation cancels real call bridge and controller', utterance.paused && !CHATS_VOICE.active && CHATS_TTS_BRIDGE.playback.state === 'idle', state());
        history.back();
        await wait(() => SEC === 'chats', 'native Back');
        check('call navigation Back preserves exact named identity', chatsVoiceChatIdentity() === identity, { before: identity, after: chatsVoiceChatIdentity() });
        late.start?.(); late.end?.(); late.error?.({ error: 'fixture-late-error' }); await tick();
        check('late call callbacks stay silent after navigation', arbitration.utterances.every(item => item.paused) && CHATS_TTS_BRIDGE.playback.state === 'idle' && !CHATS_VOICE.active, state());
        const message = await playLocal(); endChatsCall();
        check('explicit call cancel clears current message ownership', message.paused && CHAT_MESSAGE_SPEECH === null && CHAT_MESSAGE_AUDIO.playback.state === 'idle', state());
      } else if (caseName.startsWith('local-to-call-late-')) {
        const audio = getChatMessageAudio(), original = audio.speak.bind(audio);
        let oldPromise;
        audio.speak = (...args) => (oldPromise = original(...args));
        const pending = await playLocal(true), oldTicket = CHAT_MESSAGE_SPEECH;
        const utterance = await startCall();
        const before = fixtureAudio.length;
        pending.release(caseName.endsWith('error') ? 503 : 200);
        await oldPromise; await tick();
        check('call gesture aborts pending local speech', pending.signal.aborted && oldTicket.button.getAttribute('aria-pressed') === 'false');
        check('late local result preserves newer conversation owner', fixtureAudio.length === before && !utterance.paused && CHATS_TTS_BRIDGE.playback.state === 'playing' && CHATS_VOICE.active && CHAT_MESSAGE_SPEECH === null, state());
        endChatsCall();
        check('explicit call cancel stops real bridge audio', utterance.paused && CHATS_TTS_BRIDGE.playback.state === 'idle' && !CHATS_VOICE.active, state());
      } else if (caseName === 'message-cue-priority' || caseName === 'dual-client-priority') {
        if (!sound) {
          checks.push({ name: 'event arbitration requires mounted release adapter', pass: false, blockedBy: 'absent-event-adapter' });
          return checks;
        }
        const initialCue = cue('initial');
        check('idle future event sounds before speech', initialCue?.played, { result: initialCue, ...state() });
        const activeCue = arbitration.cues.at(-1);
        publishRelease(); // Establish the real adapter source high-water baseline.
        if (caseName === 'message-cue-priority') {
          const pending = await playLocal(true);
          check('local preparing stops active event cue', activeCue?.stopped && CHAT_MESSAGE_AUDIO.playback.state === 'preparing', state());
          const suppressedId = `${caseName}-suppressed`;
          const preparation = sound.messageAccepted({ messageId: suppressedId, accepted: true });
          check('local preparing suppresses new event cue', !preparation.played, preparation);
          allCuesSuppressed('local preparing');
          const before = arbitration.cues.length;
          pending.release();
          await wait(() => CHAT_MESSAGE_AUDIO.playback.state === 'playing', 'held local playback');
          const playing = cue('playing');
          check('local playing suppresses event cue', !playing.played && arbitration.cues.length === before, playing);
          allCuesSuppressed('local playing');
          stopChatMessageSpeech();
          const replay = sound.messageAccepted({ messageId: suppressedId, accepted: true });
          check('cancel never replays consumed event', !replay.played && arbitration.cues.length === before, replay);
          const future = cue('future');
          check('future event resumes after local cancellation', future.played, future);
        } else {
          const call = getChatsTtsBridge();
          const callPromise = call.speak('Fixture direct bridge owner.');
          check('conversation preparing stops active event cue', activeCue?.stopped && call.playback.state === 'preparing', state());
          const preparing = cue('call-preparing');
          check('conversation preparing suppresses event cue', !preparing.played, preparing);
          allCuesSuppressed('conversation preparing');
          await wait(() => call.playback.state === 'playing', 'direct call bridge');
          const message = getChatMessageAudio();
          const localPromise = message.speak('Fixture overlapping current local owner.');
          await wait(() => message.playback.state === 'playing', 'direct message playback');
          message.cancel(); await localPromise;
          sound.onSpeech({ state: 'idle' }); sound.onSpeech({ state: 'error', code: 'stale' });
          const callOnly = cue('call-only');
          check('message idle and stale callbacks retain call priority', !callOnly.played && call.playback.state === 'playing', state());
          allCuesSuppressed('conversation alone playing');
          const nextLocal = message.speak('Fixture second current local owner.');
          await wait(() => message.playback.state === 'playing', 'second message playback');
          call.cancel(); await callPromise;
          const messageOnly = cue('message-only');
          check('call idle retains current message priority', !messageOnly.played && message.playback.state === 'playing', state());
          allCuesSuppressed('message alone playing');
          message.cancel(); await nextLocal;
          const future = cue('both-idle');
          check('future event resumes only after both clients stop', future.played, { result: future, ...state() });
        }
        finishCues();
      }
    } catch (error) {
      check('scenario completed', false, { error: String(error), ...state() });
    } finally {
      stopChatMessageSpeech(); CHATS_TTS_BRIDGE?.cancel(); CHATS_VOICE?.stop(); finishCues();
    }
    return checks;
  })();
}
