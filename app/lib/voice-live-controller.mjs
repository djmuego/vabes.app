/** W89-LIVE: offline session controller — one mic owner, turn IDs, barge-in, stale suppression. */

import { createVoiceLivePlaybackQueue } from './voice-live-playback-queue.mjs';

export const VOICE_LIVE_STATES = Object.freeze([
  'off',
  'connecting',
  'listening',
  'thinking',
  'speaking',
  'reconnecting',
  'error',
]);

/**
 * @param {{
 *   onRelease?: () => void,
 *   now?: () => number,
 * }} [opts]
 */
export function createVoiceLiveController(opts = {}) {
  const onRelease = opts.onRelease ?? (() => {});
  const now = opts.now ?? (() => Date.now());

  let state = 'off';
  let sessionStartedAt = null;
  let turnSeq = 0;
  /** @type {string | null} */
  let activeTurnId = null;
  let playbackGeneration = 0;
  let suppressUserCapture = false;
  const queue = createVoiceLivePlaybackQueue();
  let releaseNotified = false;

  function notifyReleaseOnce() {
    if (releaseNotified) return;
    releaseNotified = true;
    onRelease();
  }

  function flushPlayback(reason) {
    const dropped = queue.flush();
    playbackGeneration += 1;
    return { dropped, reason, generation: playbackGeneration };
  }

  return {
    get state() {
      return state;
    },
    get activeTurnId() {
      return activeTurnId;
    },
    get playbackGeneration() {
      return playbackGeneration;
    },
    get suppressUserCapture() {
      return suppressUserCapture;
    },
    get pendingPlayback() {
      return queue.pendingCount;
    },

    /** Explicit owner gesture — no background start. */
    startConversation() {
      if (state !== 'off' && state !== 'error') {
        return { ok: false, error: 'already-active' };
      }
      releaseNotified = false;
      sessionStartedAt = now();
      turnSeq = 0;
      activeTurnId = null;
      playbackGeneration = 0;
      suppressUserCapture = false;
      queue.flush();
      state = 'connecting';
      return { ok: true, sessionStartedAt };
    },

    markConnected() {
      if (state !== 'connecting' && state !== 'reconnecting') {
        return { ok: false, error: 'unexpected-state' };
      }
      state = 'listening';
      return { ok: true };
    },

    beginOwnerTurn() {
      if (state === 'off') return { ok: false, error: 'session-off' };
      turnSeq += 1;
      activeTurnId = `turn-${turnSeq}`;
      flushPlayback('new-owner-turn');
      state = 'listening';
      return { ok: true, turnId: activeTurnId };
    },

    markThinking(turnId) {
      if (!activeTurnId || turnId !== activeTurnId) {
        return { ok: false, error: 'stale-turn' };
      }
      state = 'thinking';
      return { ok: true };
    },

    /**
     * @param {{ turnId: string, chunkId: string, generation: number, cancel?: () => void }} input
     */
    enqueueAssistantAudio(input) {
      if (state === 'off') return { ok: false, error: 'session-off' };
      if (input.turnId !== activeTurnId) return { ok: false, error: 'stale-turn' };
      if (input.generation !== playbackGeneration) {
        return { ok: false, error: 'stale-generation' };
      }
      state = 'speaking';
      suppressUserCapture = true;
      queue.enqueue({
        cancel: input.cancel ?? (() => {}),
      });
      return { ok: true, chunkId: input.chunkId };
    },

    completeTurn(turnId) {
      if (turnId !== activeTurnId) return { ok: false, error: 'stale-turn' };
      suppressUserCapture = false;
      if (queue.pendingCount === 0) state = 'listening';
      return { ok: true };
    },

    /** Barge-in: cancel queued + current playback; ignore late chunks. */
    interruptAssistant() {
      if (state === 'off') return { ok: false, error: 'session-off' };
      const flush = flushPlayback('barge-in');
      suppressUserCapture = false;
      state = 'listening';
      return { ok: true, ...flush };
    },

    /** Prevent assistant TTS from becoming a new user turn. */
    shouldAcceptUserTranscript(text) {
      if (suppressUserCapture) return { ok: false, reason: 'assistant-speaking' };
      if (state !== 'listening') return { ok: false, reason: 'not-listening' };
      const trimmed = String(text ?? '').trim();
      if (!trimmed) return { ok: false, reason: 'empty' };
      return { ok: true };
    },

    stopConversation() {
      flushPlayback('stop');
      activeTurnId = null;
      suppressUserCapture = false;
      state = 'off';
      sessionStartedAt = null;
      notifyReleaseOnce();
      return { ok: true };
    },

    markError(message) {
      flushPlayback('error');
      activeTurnId = null;
      suppressUserCapture = false;
      state = 'error';
      sessionStartedAt = null;
      notifyReleaseOnce();
      return { ok: true, message: String(message ?? '') };
    },
  };
}
