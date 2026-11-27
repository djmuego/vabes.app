import { SOUND_CLASSES } from './sound-events.mjs';

export const CHAT_CUE_LEVEL = 0.5;
export const CHAT_CUE_FILES = Object.freeze({
  'mic-ready': 'mic-ready-soft.wav',
  'message-sent': 'message-sent-soft.wav',
  notification: 'notification-soft.wav',
});

const defaultAssetBase = new URL('../../brand/agents/chat-sounds-1119/', import.meta.url);

async function decodeClip(url, context) {
  const response = await fetch(url);
  if (!response.ok) throw new Error('Chat sound asset unavailable');
  return context.decodeAudioData(await response.arrayBuffer());
}

/** One instance per page. Call only from confirmed event hooks, never from rendering. */
export function createChatInteractionSounds({
  getSettings,
  assetBase = defaultAssetBase,
  createContext = () => new (globalThis.AudioContext || globalThis.webkitAudioContext)(),
  loadBuffer = decodeClip,
  isHidden = () => globalThis.document?.hidden === true,
  userActivation = () => globalThis.navigator?.userActivation,
} = {}) {
  if (typeof getSettings !== 'function') throw new TypeError('getSettings is required');

  const seen = new Set();
  const buffers = new Map();
  let context = null;
  let unlocking = null;
  let active = null;
  let disposed = false;

  function level() {
    try {
      const settings = getSettings();
      return settings?.enabled === true && Number.isFinite(settings.volume)
        ? Math.max(0, Math.min(1, settings.volume)) * CHAT_CUE_LEVEL : 0;
    } catch {
      return 0;
    }
  }

  function stop() {
    const current = active;
    active = null;
    if (!current) return;
    try { current.source.stop(); } catch { /* Already ended. */ }
    current.source.disconnect();
    current.gain.disconnect();
  }

  function syncSettings() {
    const volume = level();
    if (volume <= 0 || isHidden()) stop();
    else if (active) active.gain.gain.setValueAtTime(volume, context.currentTime);
  }

  async function prepare() {
    try {
      context ??= createContext();
      // Resuming is confined to a trusted user gesture. Event playback never resumes audio.
      if (context.state !== 'running') await context.resume();
      if (disposed || context.state !== 'running') return false;
      await Promise.all(Object.entries(CHAT_CUE_FILES).map(async ([cue, file]) => {
        if (!buffers.has(cue)) {
          const buffer = await loadBuffer(new URL(file, assetBase), context);
          if (!disposed) buffers.set(cue, buffer);
        }
      }));
      return !disposed && context.state === 'running' && level() > 0 && !isHidden();
    } catch {
      return false;
    }
  }

  function unlockFromGesture(event) {
    if (disposed || level() <= 0 || isHidden() || event?.isTrusted !== true || event.repeat
      || !['pointerdown', 'keydown'].includes(event.type) || userActivation()?.isActive === false) {
      return Promise.resolve(false);
    }
    if (!unlocking) unlocking = prepare().finally(() => { unlocking = null; });
    return unlocking;
  }

  function playOnce(cue, id) {
    if (disposed) return { played: false, reason: 'disposed' };
    if (typeof id !== 'string' || !id.trim()) return { played: false, reason: 'missing-id' };
    const key = `${cue}:${id}`;
    if (seen.has(key)) return { played: false, reason: 'duplicate' };
    // Remember even inaudible events so enabling audio cannot replay history.
    seen.add(key);
    const volume = level();
    if (volume <= 0) return { played: false, reason: 'muted' };
    if (isHidden()) return { played: false, reason: 'hidden' };
    if (context?.state !== 'running' || !buffers.has(cue)) return { played: false, reason: 'not-ready' };
    if (active) return { played: false, reason: 'busy' };

    let source;
    let gain;
    try {
      source = context.createBufferSource();
      gain = context.createGain();
      source.buffer = buffers.get(cue);
      gain.gain.setValueAtTime(volume, context.currentTime);
      source.connect(gain);
      gain.connect(context.destination);
      const current = { source, gain };
      source.onended = () => {
        if (active === current) active = null;
        source.disconnect();
        gain.disconnect();
      };
      active = current;
      source.start();
      return { played: true, reason: 'played' };
    } catch {
      active = null;
      source?.disconnect();
      gain?.disconnect();
      return { played: false, reason: 'unavailable' };
    }
  }

  function microphoneReady({ sessionId, ready } = {}) {
    if (ready !== true) return { played: false, reason: 'unconfirmed' };
    return playOnce('mic-ready', sessionId);
  }

  function messageAccepted({ messageId, accepted } = {}) {
    if (accepted !== true) return { played: false, reason: 'unconfirmed' };
    return playOnce('message-sent', messageId);
  }

  function notification({ eventId, isNew, decision } = {}) {
    if (disposed) return { played: false, reason: 'disposed' };
    // The existing sound-events policy owns quiet hours, project filters and cooldowns.
    if (isNew !== true || !SOUND_CLASSES.includes(decision?.play)) {
      if (typeof eventId === 'string' && eventId.trim()) seen.add(`notification:${eventId}`);
      return { played: false, reason: 'not-new-or-suppressed' };
    }
    return playOnce('notification', eventId);
  }

  function dispose() {
    disposed = true;
    stop();
    buffers.clear();
    seen.clear();
    try { void context?.close().catch(() => {}); } catch { /* No audio backend. */ }
  }

  return Object.freeze({ unlockFromGesture, microphoneReady, messageAccepted, notification, syncSettings, dispose });
}
