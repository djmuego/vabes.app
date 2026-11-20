import { mountChatEventSounds, CHAT_SOUND_SNAPSHOT_EVENT } from '../chat-event-sound-adapter.mjs';
import { createSoundEventState, applySoundEvent } from '../sound-events.mjs';

export class SoundTarget extends EventTarget {
  hidden = false;
  handlers = new Map();
  addEventListener(type, fn, options) {
    super.addEventListener(type, fn, options);
    if (!this.handlers.has(type)) this.handlers.set(type, new Set());
    this.handlers.get(type).add(fn);
  }
  removeEventListener(type, fn, options) { super.removeEventListener(type, fn, options); this.handlers.get(type)?.delete(fn); }
  count(type) { return this.handlers.get(type)?.size || 0; }
}
export function soundEvent(type, detail, persisted) {
  const event = new Event(type);
  Object.assign(event, { detail, persisted });
  return event;
}

/** In-memory device/policy fixture only. No WAVs, network, browser or audio output. */
export async function eventSoundFixture({ document = new SoundTarget(), window = new SoundTarget(),
  initialSpeech = 'idle', decide, getSpeechState } = {}) {
  const settings = { enabled: true, volume: 0.5, presentation: { audioOwner: 'browser' } };
  let speechState = initialSpeech;
  const starts = [], decisions = [];
  const policy = createSoundEventState({ quietHours: { enabled: false } });
  const context = {
    state: 'running', currentTime: 0, destination: {}, async close() { this.state = 'closed'; },
    createGain() { return { gain: { value: 0, setValueAtTime(value) { this.value = value; } }, connect() {}, disconnect() {} }; },
    createBufferSource() { return {
      connect(gain) { this.gain = gain; }, disconnect() {},
      start() { starts.push(this); }, stop() { this.stopped = true; this.onended?.(); },
    }; },
  };
  const options = {
    document, window, getSettings: () => settings,
    getSpeechState: getSpeechState === undefined ? () => ({ state: speechState }) : getSpeechState,
    decideNotification(input) {
      decisions.push(input);
      return decide ? decide(input) : applySoundEvent(policy, { verdict: 'GO', project: 'vabes' }, input.snapshot.now);
    },
    soundOptions: { createContext: () => context, loadBuffer: async url => url.pathname.split('/').at(-1),
      userActivation: () => ({ isActive: true }) },
  };
  const adapter = mountChatEventSounds(options);
  const prepare = () => adapter.unlockFromGesture({ type: 'pointerdown', isTrusted: true });
  await prepare();
  const startAt = new Date(2026, 10, 20, 12).getTime();
  return { adapter, document, window, settings, starts, decisions, context, prepare,
    installAgain: () => mountChatEventSounds(options),
    detail(count, advance = 0, extra = {}) { return { snapshot: { now: startAt + advance, summary: { releasesToday: count } },
      ordinaryReleaseEligible: true, audioOwner: 'browser', ...extra }; },
    status(count, advance = 0, extra = {}) {
      document.dispatchEvent(soundEvent(CHAT_SOUND_SNAPSHOT_EVENT, this.detail(count, advance, extra)));
    },
    speech(state) { speechState = state; adapter.onSpeech({ state }); },
    readSpeech(state) { speechState = state; },
    setHidden(value) { document.hidden = value; document.dispatchEvent(soundEvent('visibilitychange')); },
    finish() { const current = starts.at(-1); if (current) current.finished = true; current?.onended?.(); },
    dispose() { adapter.dispose(); },
  };
}
