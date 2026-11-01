/** Live gain on the active speech player without restart or resynthesis (W91-LIVE-VOLUME). */

export function clampUnitVolume(value, fallback = 0.8) {
  const n = Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(0, Math.min(1, n));
}

/** Prefer dashboard broadcast volume (includes draft while dragging). */
export function resolveLiveVolumeFromEvent(detail, committedVolume = 0.8) {
  if (detail && typeof detail === 'object' && Number.isFinite(Number(detail.volume))) {
    return clampUnitVolume(detail.volume, clampUnitVolume(committedVolume));
  }
  return clampUnitVolume(committedVolume);
}

/**
 * Apply volume to the same HTMLMediaElement; at zero pause and silence without replacing the node.
 * @returns {{ applied: boolean, muted: boolean, stopped?: boolean }}
 */
export function applyLiveSpeechVolume(player, volume) {
  const v = clampUnitVolume(volume);
  if (!player || typeof player !== 'object') {
    return { applied: false, muted: v === 0 };
  }
  if (v === 0) {
    try {
      player.pause?.();
    } catch {
      /* ignore */
    }
    player.volume = 0;
    return { applied: true, muted: true, stopped: true };
  }
  player.volume = v;
  return { applied: true, muted: false };
}

export function shouldSilenceLiveSpeech(volume) {
  return clampUnitVolume(volume) === 0;
}

/** Event payload for vabes-audio-setting: preview draft while dragging, else committed volume. */
export function buildAudioSettingDetail({ enabled, volume, volumeDraft = null }) {
  const committed = clampUnitVolume(volume);
  const effective =
    volumeDraft === null || volumeDraft === undefined
      ? committed
      : clampUnitVolume(volumeDraft, committed);
  return { enabled: !!enabled, volume: effective };
}

/** Heartbeat/status poll must not overwrite volume while the user is dragging the slider. */
export function shouldApplyPolledSoundVolume({ volumeDraft = null, pendingSettings = false }) {
  if (pendingSettings) return false;
  return volumeDraft === null || volumeDraft === undefined;
}

/**
 * Production owl-chat listener: same player gain, zero silences without starting new playback.
 */
export function applyChatLiveVolumeFromDetail(
  state,
  detail,
  { committedVolume = 0.8, talk = () => {}, speechSynthesis = null } = {},
) {
  const v = resolveLiveVolumeFromEvent(detail, committedVolume);
  if (state?.audio) applyLiveSpeechVolume(state.audio, v);
  if (state?.browserUtterance) state.browserUtterance.volume = v;
  let synthesisCancelled = false;
  if (shouldSilenceLiveSpeech(v)) {
    try {
      state?.audio?.pause?.();
    } catch {
      /* ignore */
    }
    try {
      if (speechSynthesis?.cancel) {
        speechSynthesis.cancel();
        synthesisCancelled = true;
      }
    } catch {
      /* ignore */
    }
    talk(0);
  }
  return { volume: v, synthesisCancelled, stopped: shouldSilenceLiveSpeech(v) };
}

/**
 * Production `vabes-audio-setting` handler (owl-chat / embedded bundle).
 * @param {object} liveVolumeModule — typically globalThis.VabesLiveSpeechVolume
 */
export function applyLiveVolumeFromEvent(
  state,
  detail,
  { liveVolumeModule = null, committedVolume = 0.8, talk = () => {}, speechSynthesis = null } = {},
) {
  const L = liveVolumeModule;
  if (!L) return undefined;
  if (typeof L.applyChatLiveVolumeFromDetail === 'function') {
    return L.applyChatLiveVolumeFromDetail(state, detail, {
      committedVolume,
      talk,
      speechSynthesis,
    });
  }
  const v = L.resolveLiveVolumeFromEvent(detail, committedVolume);
  if (state?.audio) L.applyLiveSpeechVolume(state.audio, v);
  if (state?.browserUtterance) state.browserUtterance.volume = v;
  if (L.shouldSilenceLiveSpeech(v)) {
    try {
      state?.audio?.pause?.();
    } catch {
      /* ignore */
    }
    try {
      speechSynthesis?.cancel?.();
    } catch {
      /* ignore */
    }
    talk(0);
  }
  return { volume: v };
}

/** Register the production listener; returns the inner handler for tests. */
export function bindVabesAudioSettingListener(
  doc,
  state,
  { liveVolumeModule, getCommittedVolume, talk = () => {}, speechSynthesis = null },
) {
  const onEvent = (event) => {
    applyLiveVolumeFromEvent(state, event?.detail, {
      liveVolumeModule,
      committedVolume:
        typeof getCommittedVolume === 'function' ? getCommittedVolume() : 0.8,
      talk,
      speechSynthesis,
    });
  };
  doc.addEventListener('vabes-audio-setting', onEvent);
  return onEvent;
}
