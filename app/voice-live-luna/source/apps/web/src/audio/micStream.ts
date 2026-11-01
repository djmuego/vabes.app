import type { MicInputClass } from '@luna/contracts';

import { computeRmsInt16 } from './rms';
import { CAPTURE_WORKLET_NAME } from './capture-worklet-constants';
import { classifyMicLabel } from './micInput';

const CAPTURE_SAMPLE_RATE = 16_000; // docs/WS-PROTOCOL.md: audio_in is PCM16 16 kHz mono

export interface MicStreamOptions {
  /** One 20 ms PCM16 frame, ready to send as an audio_in binary frame. */
  onFrame: (pcm: Int16Array) => void;
  /** Same source as onFrame's chunks — one RMS number per real frame, no separate poll loop. */
  onLevel?: (rms: number) => void;
  /**
   * Which input to open, from micInput.pickMicDevice. Absent means "whatever the browser
   * ranks first" — which on a Mac is how Luna ended up listening to an iPhone (M-016), so
   * callers are expected to pass one.
   */
  deviceId?: string;
}

export interface MicStream {
  /** What the platform actually gave us; false means barge-in will not work (S1-01-PLAN §2). */
  readonly echoCancellationActive: boolean;
  /**
   * The device we are actually on, straight from the track — not what we asked for. Asking and
   * getting are different things, and the whole of M-016 was the gap between them.
   *
   * `label` never leaves the renderer (it is the owner's phone name on a Continuity input);
   * `inputClass` is what goes to the core. See @luna/contracts MicInputClass.
   */
  readonly label: string;
  readonly inputClass: MicInputClass;
  /** Stops the mic, disconnects the graph, closes the capture context. Safe to call more than once. */
  stop: () => void;
}

/**
 * Opens the microphone with echo cancellation and streams PCM16 16 kHz frames through
 * `onFrame` until `stop()`. This is the ONE place in the renderer that calls
 * getUserMedia for voice — playback must go through the renderer's own AudioContext
 * (README.md), and this must be the only capture, or two independent opens would both
 * fight the OS for the same device and this module's RMS would no longer be the
 * single source the mic level display uses (docs/tasks/S1-01-PLAN.md §2).
 */
export async function startMicStream(options: MicStreamOptions): Promise<MicStream> {
  // `exact`, not `ideal`: with `ideal` the browser silently substitutes another device when the
  // asked-for one is gone, and we are back to M-016 — listening to the wrong microphone and not
  // knowing it. `exact` fails loudly (OverconstrainedError) so the caller can fall back and SAY so.
  const stream = await navigator.mediaDevices.getUserMedia({
    audio: {
      ...(options.deviceId === undefined ? {} : { deviceId: { exact: options.deviceId } }),
      echoCancellation: true,
      noiseSuppression: true,
      autoGainControl: true,
      channelCount: 1,
    },
  });
  const track = stream.getAudioTracks()[0];
  const echoCancellationActive = track.getSettings().echoCancellation === true;
  const label = track.label;
  const inputClass = classifyMicLabel(label);

  let context: AudioContext | undefined;
  try {
    context = new AudioContext({ sampleRate: CAPTURE_SAMPLE_RATE });
    await context.resume();
    // capture-worklet.js is plain JS on purpose (see its own header comment) and is
    // excluded from Vite's asset inlining (vite.config.ts) so this is always a real,
    // same-origin file — the packaged app's CSP (script-src 'self') would block
    // addModule() loading a data: URL, which a small inlined asset would become.
    const workletUrl = new URL('./capture-worklet.js', import.meta.url);
    await context.audioWorklet.addModule(workletUrl.href);

    const source = context.createMediaStreamSource(stream);
    const node = new AudioWorkletNode(context, CAPTURE_WORKLET_NAME);
    source.connect(node);

    let stopped = false;
    node.port.onmessage = (event: MessageEvent<ArrayBuffer>) => {
      if (stopped) {
        return;
      }
      const pcm = new Int16Array(event.data);
      options.onFrame(pcm);
      options.onLevel?.(computeRmsInt16(pcm));
    };

    const openContext = context;
    return {
      echoCancellationActive,
      label,
      inputClass,
      stop: () => {
        if (stopped) {
          return;
        }
        stopped = true;
        node.port.onmessage = null;
        source.disconnect();
        for (const t of stream.getTracks()) {
          t.stop();
        }
        void openContext.close();
      },
    };
  } catch (error) {
    // Same reasoning as microphone.ts: anything failing after getUserMedia would
    // otherwise leave the mic on with no handle left to stop it.
    for (const t of stream.getTracks()) {
      t.stop();
    }
    void context?.close();
    throw error;
  }
}
