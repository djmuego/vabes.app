// Reused from the owner-provided Luna source; see provenance.json.
import { computeRmsInt16 } from './rms.mjs';
export class PlaybackQueue {
    clock;
    leadSeconds;
    nextAtSeconds = 0;
    scheduled = [];
    lastLevel = 0;
    constructor(clock, leadSeconds = 0.02) {
        this.clock = clock;
        this.leadSeconds = leadSeconds;
    }
    enqueue(pcm) {
        const atSeconds = Math.max(this.clock.now() + this.leadSeconds, this.nextAtSeconds);
        const { stop, durationSec } = this.clock.schedule(pcm, atSeconds);
        this.nextAtSeconds = atSeconds + durationSec;
        this.scheduled.push({ stop });
        this.lastLevel = computeRmsInt16(pcm);
    }
    flush() {
        for (const chunk of this.scheduled.splice(0)) {
            try {
                chunk.stop();
            }
            catch {
            }
        }
        this.nextAtSeconds = 0;
        this.lastLevel = 0;
    }
    get isPlaying() {
        return this.clock.now() < this.nextAtSeconds;
    }
    get outputLevel() {
        return this.isPlaying ? this.lastLevel : 0;
    }
}
export function createAudioContextClock(context) {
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
