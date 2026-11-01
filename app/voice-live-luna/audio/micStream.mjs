// Reused from the owner-provided Luna source; see provenance.json.
import { computeRmsInt16 } from './rms.mjs';
import { CAPTURE_WORKLET_NAME } from './capture-worklet-constants.mjs';
import { classifyMicLabel } from './micInput.mjs';
const CAPTURE_SAMPLE_RATE = 16_000;
export async function startMicStream(options) {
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
    let context;
    try {
        context = new AudioContext({ sampleRate: CAPTURE_SAMPLE_RATE });
        await context.resume();
        const workletUrl = new URL('./capture-worklet.js', import.meta.url);
        await context.audioWorklet.addModule(workletUrl.href);
        const source = context.createMediaStreamSource(stream);
        const node = new AudioWorkletNode(context, CAPTURE_WORKLET_NAME);
        source.connect(node);
        let stopped = false;
        node.port.onmessage = (event) => {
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
    }
    catch (error) {
        for (const t of stream.getTracks()) {
            t.stop();
        }
        void context?.close();
        throw error;
    }
}
