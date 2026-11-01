/**
 * Root-mean-square of a buffer of samples in the -1..1 range, clamped to 0..1.
 * This is the only real measure of "how loud is the mic right now" — no decoration,
 * no fake animation (CLAUDE.md: every UI indicator must come from a real source).
 */
export function computeRms(samples: Float32Array<ArrayBufferLike>): number {
  if (samples.length === 0) {
    return 0;
  }
  let sumOfSquares = 0;
  for (let i = 0; i < samples.length; i++) {
    sumOfSquares += samples[i] * samples[i];
  }
  const rms = Math.sqrt(sumOfSquares / samples.length);
  return Math.min(1, rms);
}

/** Reusable scratch buffer + computeRms, for a caller that polls an AnalyserNode every frame. */
export function readRmsLevel(analyser: AnalyserNode, scratch: Float32Array<ArrayBuffer>): number {
  analyser.getFloatTimeDomainData(scratch);
  return computeRms(scratch);
}

/**
 * Same measure as computeRms, straight from the PCM16 samples the mic worklet and the
 * playback queue already handle (docs/WS-PROTOCOL.md audio frames) — one formula for
 * "how loud", whether the source is an AnalyserNode's floats or a network frame's ints.
 */
export function computeRmsInt16(samples: Int16Array): number {
  if (samples.length === 0) {
    return 0;
  }
  let sumOfSquares = 0;
  for (let i = 0; i < samples.length; i++) {
    const normalized = samples[i] / 32768;
    sumOfSquares += normalized * normalized;
  }
  return Math.min(1, Math.sqrt(sumOfSquares / samples.length));
}
