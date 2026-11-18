import { mkdir, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { CHAT_CUE_LEVEL } from '../app/lib/chat-interaction-sounds.mjs';

const sampleRate = 48_000;
const output = new URL('../brand/agents/chat-sounds-1119/', import.meta.url);
const cues = [
  { name: 'mic-ready-soft', duration: 0.132, peakDb: -22, notes: [[0.006, 0.074, 520, 1], [0.047, 0.078, 650, 0.66]] },
  { name: 'message-sent-soft', duration: 0.096, peakDb: -23, notes: [[0.005, 0.083, 700, 1, -145]] },
  { name: 'notification-soft', duration: 0.224, peakDb: -24, notes: [[0.006, 0.098, 590, 1], [0.106, 0.108, 785, 0.72]] },
];

function render(cue) {
  const samples = new Float64Array(Math.round(cue.duration * sampleRate));
  for (const [offset, duration, frequency, weight, glide = 0] of cue.notes) {
    for (let i = Math.round(offset * sampleRate); i < samples.length; i++) {
      const time = i / sampleRate - offset;
      if (time < 0 || time >= duration) continue;
      const attack = Math.sin(Math.min(1, time / 0.007) * Math.PI / 2) ** 2;
      const tail = Math.sin(Math.min(1, (duration - time) / 0.025) * Math.PI / 2) ** 2;
      const envelope = attack * tail * Math.exp(-3.8 * time / duration);
      const phase = 2 * Math.PI * (frequency * time + glide * time * time / (2 * duration));
      samples[i] += weight * envelope * (Math.sin(phase) + 0.09 * Math.sin(2 * phase) + 0.018 * Math.sin(3 * phase));
    }
  }
  const scale = 10 ** (cue.peakDb / 20) / samples.reduce((peak, value) => Math.max(peak, Math.abs(value)), 0);
  return Int16Array.from(samples, value => Math.round(value * scale * 32767));
}

function wav(samples) {
  const buffer = Buffer.alloc(44 + samples.length * 2);
  buffer.write('RIFF', 0); buffer.writeUInt32LE(buffer.length - 8, 4); buffer.write('WAVEfmt ', 8);
  buffer.writeUInt32LE(16, 16); buffer.writeUInt16LE(1, 20); buffer.writeUInt16LE(1, 22);
  buffer.writeUInt32LE(sampleRate, 24); buffer.writeUInt32LE(sampleRate * 2, 28);
  buffer.writeUInt16LE(2, 32); buffer.writeUInt16LE(16, 34); buffer.write('data', 36);
  buffer.writeUInt32LE(samples.length * 2, 40);
  samples.forEach((value, i) => buffer.writeInt16LE(value, 44 + i * 2));
  return buffer;
}

function measure(cue, samples) {
  const peak = samples.reduce((value, sample) => Math.max(value, Math.abs(sample)), 0) / 32768;
  const rms = Math.sqrt(samples.reduce((value, sample) => value + sample ** 2, 0) / samples.length) / 32768;
  const rounded = value => Math.round(value * 100_000) / 100_000;
  return {
    file: `${cue.name}.wav`, sampleRate, channels: 1, bitsPerSample: 16,
    durationMs: samples.length * 1000 / sampleRate, peak: rounded(peak), rms: rounded(rms),
    peakDbFS: rounded(20 * Math.log10(peak)), rmsDbFS: rounded(20 * Math.log10(rms)),
    defaultMaster: 0.5, cueLevel: CHAT_CUE_LEVEL,
    defaultPlaybackPeakDbFS: rounded(20 * Math.log10(peak * 0.5 * CHAT_CUE_LEVEL)),
  };
}

await mkdir(output, { recursive: true });
const measurements = [];
for (const cue of cues) {
  const samples = render(cue);
  await writeFile(new URL(`${cue.name}.wav`, output), wav(samples));
  measurements.push(measure(cue, samples));
}
await writeFile(new URL('measurements.json', output), `${JSON.stringify({ revision: 1, synthesis: 'Original deterministic additive sine synthesis. No recorded or external source.', cues: measurements }, null, 2)}\n`);
console.log(`Wrote ${measurements.length} original cues to ${fileURLToPath(output)}`);
