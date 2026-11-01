/**
 * Binary audio frames on the same WebSocket as JSON-RPC (docs/WS-PROTOCOL.md, "Аудио").
 * A small, deliberately independent copy of the wire format packages/core/src/audio-frame.ts
 * decodes on the other side: importing that module here would pull @luna/voice's
 * @google/genai dependency into the browser bundle for four bytes of header math.
 *
 *   byte 0    type    0x01 audio_in (UI → core), 0x02 audio_out (core → UI), 0x03 audio_out_flush
 *   byte 1    flags   bit 0 end_of_stream (audio_in only)
 *   bytes 2-3 seq     uint16 LE, wraps — logs only, not correctness
 *   bytes 4…  payload PCM16 LE
 */
export const AudioFrameType = {
  AudioIn: 0x01,
  AudioOut: 0x02,
  AudioOutFlush: 0x03,
} as const;
export type AudioFrameType = (typeof AudioFrameType)[keyof typeof AudioFrameType];

const HEADER_BYTES = 4;
const END_OF_STREAM_FLAG = 0x01;

export interface DecodedAudioFrame {
  type: AudioFrameType;
  flags: number;
  seq: number;
  pcm: Int16Array;
}

export function encodeAudioFrame(type: AudioFrameType, seq: number, pcm: Int16Array, options: { endOfStream?: boolean } = {}): ArrayBuffer {
  const frame = new ArrayBuffer(HEADER_BYTES + pcm.byteLength);
  const view = new DataView(frame);
  view.setUint8(0, type);
  view.setUint8(1, options.endOfStream ? END_OF_STREAM_FLAG : 0);
  view.setUint16(2, seq & 0xffff, true);
  new Uint8Array(frame, HEADER_BYTES).set(new Uint8Array(pcm.buffer, pcm.byteOffset, pcm.byteLength));
  return frame;
}

/** Throws with a readable reason on a frame too short to have a header. */
export function decodeAudioFrame(data: ArrayBuffer): DecodedAudioFrame {
  if (data.byteLength < HEADER_BYTES) {
    throw new Error(`audio frame too short: ${data.byteLength} bytes`);
  }
  const view = new DataView(data);
  const type = view.getUint8(0) as AudioFrameType;
  const flags = view.getUint8(1);
  const seq = view.getUint16(2, true);
  const payloadBytes = data.byteLength - HEADER_BYTES;
  // A copy, not a view: the frame's own ArrayBuffer may be a scratch buffer the socket
  // implementation reuses for the next incoming message.
  const pcm = new Int16Array(payloadBytes / 2);
  new Uint8Array(pcm.buffer).set(new Uint8Array(data, HEADER_BYTES, payloadBytes));
  return { type, flags, seq, pcm };
}
