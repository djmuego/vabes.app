/**
 * Runs in AudioWorkletGlobalScope, loaded via audioContext.audioWorklet.addModule(url)
 * (micStream.ts). Plain JavaScript, no imports and no TypeScript on purpose: Vite's
 * generic "new URL(x, import.meta.url)" asset handling treats this file as a static
 * asset to copy, not a module to bundle — a .ts source referenced that way was copied
 * verbatim, untranspiled (private/type annotations are not valid JS, confirmed by
 * inspecting an actual `vite build` output), and pulling in an import from here would
 * not have been resolved either. A self-contained .js file sidesteps both problems.
 *
 * CAPTURE_FRAME_SAMPLES and the registered name must match
 * apps/web/src/audio/capture-worklet-constants.ts exactly — that file is what
 * micStream.ts (running on the main thread, where bundling and typechecking both
 * apply normally) imports instead of this one.
 *
 * Batches the context's native-rate render quanta (128 frames each) into 320-sample
 * (20 ms at 16 kHz — the context this runs in is created at that rate, see micStream.ts)
 * Int16 chunks and posts each one to the main thread as it fills — one frame,
 * docs/WS-PROTOCOL.md's audio_in payload size, no more buffering than that.
 */
const CAPTURE_FRAME_SAMPLES = 320;
const CAPTURE_WORKLET_NAME = 'luna-capture';

class Capture extends AudioWorkletProcessor {
  constructor() {
    super();
    this.buffer = new Int16Array(CAPTURE_FRAME_SAMPLES);
    this.filled = 0;
  }

  process(inputs) {
    const channel = inputs[0]?.[0];
    if (!channel) {
      return true; // input not connected yet; keep the processor alive
    }
    for (let i = 0; i < channel.length; i++) {
      const clamped = Math.max(-1, Math.min(1, channel[i]));
      this.buffer[this.filled++] = clamped < 0 ? clamped * 32768 : clamped * 32767;
      if (this.filled === CAPTURE_FRAME_SAMPLES) {
        this.port.postMessage(this.buffer.buffer.slice(0));
        this.filled = 0;
      }
    }
    return true;
  }
}

registerProcessor(CAPTURE_WORKLET_NAME, Capture);
