import { createChatInteractionSounds } from './chat-interaction-sounds.mjs';
import { createOrdinaryReleaseSoundSource } from './chat-release-sound-source.mjs';

export const CHAT_SOUND_SNAPSHOT_EVENT = 'vabes-status-snapshot';
const mountKey = Symbol.for('vabes.chat-event-sounds.adapter');

/** Mount outside route rendering. The page owner supplies source eligibility and sound policy. */
export function mountChatEventSounds({ document = globalThis.document, window = globalThis,
  getSettings, decideNotification, getSpeechState, soundOptions = {} } = {}) {
  if (typeof getSettings !== 'function' || typeof decideNotification !== 'function') {
    throw new TypeError('getSettings and decideNotification are required');
  }
  if (!document?.addEventListener || !window?.addEventListener) throw new TypeError('Page event targets are required');
  if (document[mountKey]) return document[mountKey];

  const source = createOrdinaryReleaseSoundSource();
  let speechBusy = false, suspended = false, disposed = false;
  function readSettings() {
    try { return getSettings() || {}; } catch { return {}; }
  }
  function effectiveSettings() {
    const settings = readSettings();
    return { ...settings, enabled: settings.enabled === true && !speechBusy && !suspended };
  }
  const sounds = createChatInteractionSounds({ ...soundOptions,
    getSettings: effectiveSettings, isHidden: () => document.hidden === true });

  function onSpeech(event) {
    if (disposed) return;
    let playback = event;
    // A callback can outlive its client. The current page owner is authoritative.
    if (typeof getSpeechState === 'function') {
      try { playback = getSpeechState() || { state: 'playing' }; }
      catch { playback = { state: 'playing' }; }
    }
    speechBusy = ['preparing', 'playing'].includes(playback?.state);
    sounds.syncSettings();
  }
  function syncSettings() { if (!disposed) sounds.syncSettings(); }
  function refreshSpeechState() {
    if (typeof getSpeechState !== 'function') return;
    onSpeech();
  }
  function observeStatus(detail) {
    if (disposed) return { played: false, reason: 'disposed' };
    try {
      // Always consume source progress before ownership, visibility, mute or speech gates.
      const observed = source.observe(detail?.snapshot);
      if (!observed.isNew) return { played: false, reason: observed.reason };
      if (detail.ordinaryReleaseEligible !== true) return { played: false, reason: 'ineligible' };
      const settings = readSettings();
      if (detail.audioOwner !== 'browser' || settings.presentation?.audioOwner === 'native') {
        return { played: false, reason: 'audio-owner' };
      }
      if (suspended || document.hidden || speechBusy || settings.enabled !== true
        || !Number.isFinite(settings.volume) || settings.volume <= 0) {
        return { played: false, reason: 'suppressed' };
      }
      const decision = decideNotification({ snapshot: detail.snapshot, eventId: observed.eventId });
      // This contract is synchronous. Drain an accidental async result without queuing audio.
      if (typeof decision?.then === 'function') {
        void Promise.resolve(decision).catch(() => {});
        return { played: false, reason: 'asynchronous-policy' };
      }
      return sounds.notification({ eventId: observed.eventId, isNew: true, decision });
    } catch {
      return { played: false, reason: 'unavailable' };
    }
  }
  function snapshot(event) { observeStatus(event.detail); }
  function unlock(event) { void sounds.unlockFromGesture(event); }
  function pagehide(event) {
    if (!event.persisted) { dispose(); return; }
    suspended = true;
    syncSettings();
  }
  function pageshow(event) {
    if (!event.persisted || disposed) return;
    suspended = false;
    refreshSpeechState();
    syncSettings();
  }
  function dispose() {
    if (disposed) return;
    disposed = true;
    document.removeEventListener(CHAT_SOUND_SNAPSHOT_EVENT, snapshot);
    document.removeEventListener('vabes-audio-setting', syncSettings);
    document.removeEventListener('visibilitychange', syncSettings);
    document.removeEventListener('pointerdown', unlock);
    document.removeEventListener('keydown', unlock);
    window.removeEventListener('pagehide', pagehide);
    window.removeEventListener('pageshow', pageshow);
    delete document[mountKey];
    sounds.dispose();
  }
  const adapter = Object.freeze({ observeStatus, onSpeech, syncSettings, dispose,
    microphoneReady: sounds.microphoneReady, messageAccepted: sounds.messageAccepted,
    unlockFromGesture: sounds.unlockFromGesture,
  });
  document[mountKey] = adapter;
  document.addEventListener(CHAT_SOUND_SNAPSHOT_EVENT, snapshot);
  document.addEventListener('vabes-audio-setting', syncSettings);
  document.addEventListener('visibilitychange', syncSettings);
  document.addEventListener('pointerdown', unlock);
  document.addEventListener('keydown', unlock);
  window.addEventListener('pagehide', pagehide);
  window.addEventListener('pageshow', pageshow);
  refreshSpeechState();
  return adapter;
}
