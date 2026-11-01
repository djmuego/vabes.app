// Reused from the owner-provided Luna source; see provenance.json.
export const AudioFrameType = {
    AudioIn: 0x01,
    AudioOut: 0x02,
    AudioOutFlush: 0x03,
};
const HEADER_BYTES = 4;
const END_OF_STREAM_FLAG = 0x01;
export function encodeAudioFrame(type, seq, pcm, options = {}) {
    const frame = new ArrayBuffer(HEADER_BYTES + pcm.byteLength);
    const view = new DataView(frame);
    view.setUint8(0, type);
    view.setUint8(1, options.endOfStream ? END_OF_STREAM_FLAG : 0);
    view.setUint16(2, seq & 0xffff, true);
    new Uint8Array(frame, HEADER_BYTES).set(new Uint8Array(pcm.buffer, pcm.byteOffset, pcm.byteLength));
    return frame;
}
export function decodeAudioFrame(data) {
    if (data.byteLength < HEADER_BYTES) {
        throw new Error(`audio frame too short: ${data.byteLength} bytes`);
    }
    const view = new DataView(data);
    const type = view.getUint8(0);
    const flags = view.getUint8(1);
    const seq = view.getUint16(2, true);
    const payloadBytes = data.byteLength - HEADER_BYTES;
    const pcm = new Int16Array(payloadBytes / 2);
    new Uint8Array(pcm.buffer).set(new Uint8Array(data, HEADER_BYTES, payloadBytes));
    return { type, flags, seq, pcm };
}
