/**
 * Shared between capture-worklet.ts (runs only inside AudioWorkletGlobalScope, loaded
 * via addModule — never imported normally) and micStream.ts (runs on the main thread).
 * Kept in its own file with no worklet-only globals: micStream.ts importing
 * CAPTURE_WORKLET_NAME straight from capture-worklet.ts would evaluate that file's
 * `class Capture extends AudioWorkletProcessor` on the main thread too, where
 * AudioWorkletProcessor does not exist — this is what a plain module import does in
 * any JS engine, worklet or not.
 */
export const CAPTURE_FRAME_SAMPLES = 320; // 20 ms at 16 kHz
export const CAPTURE_WORKLET_NAME = 'luna-capture';
