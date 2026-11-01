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
