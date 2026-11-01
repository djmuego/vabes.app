import { computeRmsInt16 } from './rms';

/**
 * What PlaybackQueue needs from an audio clock: the real AudioContext in production
 * (createAudioContextClock below), a hand-driven fake in tests — the same
 * dependency-injection shape as packages/core's supervisor/transport tests.
 */
export interface PlaybackClock {
  /** Seconds, monotonic — AudioContext.currentTime's own unit. */
  now: () => number;
  /** Schedules pcm to start playing at atSeconds; returns how to cancel it and its length. */
  schedule: (pcm: Int16Array, atSeconds: number) => { stop: () => void; durationSec: number };
}

/**
 * Plays model audio in order, back to back, on one continuous timeline — never
 * overlapping and never leaving a gap when chunks arrive faster than real time (the
 * Live API generates faster than it plays, docs/tasks/S1-01-PLAN.md §4). `flush()` is
 * the audio_out_flush frame's effect: drop everything not yet heard, for a barge-in.
 */
export class PlaybackQueue {
  private nextAtSeconds = 0;
  private scheduled: { stop: () => void }[] = [];
  private lastLevel = 0;

  constructor(
    private readonly clock: PlaybackClock,
    private readonly leadSeconds = 0.02,
  ) {}

  enqueue(pcm: Int16Array): void {
    const atSeconds = Math.max(this.clock.now() + this.leadSeconds, this.nextAtSeconds);
    const { stop, durationSec } = this.clock.schedule(pcm, atSeconds);
    this.nextAtSeconds = atSeconds + durationSec;
    this.scheduled.push({ stop });
    this.lastLevel = computeRmsInt16(pcm);
  }

  /** Stops every chunk not yet heard and resets the timeline — the flush frame's effect. */
  flush(): void {
    for (const chunk of this.scheduled.splice(0)) {
      try {
        chunk.stop();
      } catch {
        // Already finished on its own between the flush decision and this call.
      }
    }
    this.nextAtSeconds = 0;
    this.lastLevel = 0;
  }

  get isPlaying(): boolean {
    return this.clock.now() < this.nextAtSeconds;
  }

  /** RMS of the chunk currently due to be sounding, 0 the instant nothing is queued ahead. */
  get outputLevel(): number {
    return this.isPlaying ? this.lastLevel : 0;
  }
}

/** The real clock: schedules PCM16 as an AudioBufferSourceNode on the given context. */
export function createAudioContextClock(context: AudioContext): PlaybackClock {
  return {
    now: () => context.currentTime,
    schedule: (pcm, atSeconds) => {
      const float32 = new Float32Array(pcm.length);
      for (let i = 0; i < pcm.length; i++) {
        float32[i] = pcm[i] / 32768;
      }
      const buffer = context.createBuffer(1, float32.length, context.sampleRate);
      buffer.copyToChannel(float32, 0);
      const source = context.createBufferSource();
      source.buffer = buffer;
      source.connect(context.destination);
      source.start(atSeconds);
      return { stop: () => source.stop(), durationSec: buffer.duration };
    },
  };
}
