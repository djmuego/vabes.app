"""Generate the original Vabes notification palette as portable PCM WAVs."""
from pathlib import Path
import hashlib
import json
import math
import random
import struct
import wave

RATE = 22050
OUT = Path(__file__).resolve().parent
VERSION = 3
MASTER_GAIN = 0.35

# Each call is (start, duration, starting pitch, ending pitch, relative level).
# Breathy asymmetric calls replace the original clean electronic note envelopes.
PALETTE = {
    "event": {
        "duration": 0.63,
        "peak": 0.23,
        "notes": [(0.025, 0.51, 805, 694, 1.0)],
    },
    "attention": {
        "duration": 1.15,
        "peak": 0.25,
        "notes": [(0.025, 0.31, 728, 648, 0.75), (0.47, 0.58, 864, 728, 1.0)],
    },
    "alert": {
        "duration": 1.12,
        "peak": 0.28,
        "notes": [(0.025, 0.22, 1050, 875, 0.85), (0.34, 0.25, 984, 834, 0.9), (0.685, 0.34, 875, 743, 1.0)],
    },
}


def render(spec):
    rng = random.Random(20261031)
    data = [0.0] * round(spec["duration"] * RATE)
    for index, (start, duration, low, high, level) in enumerate(spec["notes"]):
        phase = 0.0
        air_fast = air_slow = jitter = flutter = 0.0
        count = round(duration * RATE)
        for i in range(count):
            t = i / RATE
            u = i / max(1, count - 1)
            # A soft aspirated onset opens into a rounded "oo", not a sine beep.
            attack = 1 - math.exp(-t / 0.034)
            release = min(1.0, max(0.0, (duration - t) / 0.10)) ** 1.7
            body = 0.88 + 0.12 * math.sin(math.pi * min(1.0, u * 1.35))
            envelope = attack * release * body
            contour = 1 - math.exp(-u * 3.2)
            jitter = 0.996 * jitter + 0.004 * rng.uniform(-1, 1)
            flutter = 0.985 * flutter + 0.015 * rng.uniform(-1, 1)
            frequency = low + (high - low) * contour
            frequency *= 1 + 0.018 * jitter + 0.003 * math.sin(2 * math.pi * 5.3 * t + index)
            phase += 2 * math.pi * frequency / RATE
            noise = rng.uniform(-1, 1)
            air_fast = 0.60 * air_fast + 0.40 * noise
            air_slow = 0.94 * air_slow + 0.06 * noise
            air = air_fast - air_slow
            voice = math.sin(phase + 0.023 * math.sin(phase * 0.47))
            voice += (0.17 + 0.04 * u) * math.sin(2 * phase + 0.45)
            voice += 0.035 * math.sin(3 * phase + 0.8)
            voice += 0.065 * math.sin(phase * 0.5 + 0.12)
            breath = 0.16 * math.exp(-t / 0.085) + 0.035
            sample = envelope * level * (voice * (1 + 0.06 * flutter) + breath * air)
            pos = round(start * RATE) + i
            if pos < len(data):
                data[pos] += sample
    # Quiet early reflections add a little air around each isolated call.
    dry = data[:]
    for delay, gain in [(0.019, 0.045), (0.043, 0.022)]:
        shift = round(delay * RATE)
        for i in range(shift, len(data)):
            data[i] += dry[i - shift] * gain
    peak = max(abs(v) for v in data)
    return [v * spec["peak"] * MASTER_GAIN / peak for v in data]


def main():
    manifest = OUT / "manifest.json"
    if manifest.exists() and json.loads(manifest.read_text(encoding="utf-8")).get("version", 0) >= 4:
        raise SystemExit("Production now uses owner-provided natural calls. Run ../audio-processing/process-natural-calls.py; this legacy synthesizer will not overwrite them.")
    results = {}
    for kind, spec in PALETTE.items():
        samples = render(spec)
        pcm = b"".join(struct.pack("<h", round(v * 32767)) for v in samples)
        path = OUT / (kind + ".wav")
        with wave.open(str(path), "wb") as wav:
            wav.setnchannels(1)
            wav.setsampwidth(2)
            wav.setframerate(RATE)
            wav.writeframes(pcm)
        # Versioned preview URLs bypass cached players without adding categories.
        (OUT / (kind + "-v" + str(VERSION) + ".wav")).write_bytes(path.read_bytes())
        results[kind] = {
            "file": path.name,
            "durationSeconds": round(len(samples) / RATE, 4),
            "peak": round(max(abs(v) for v in samples), 4),
            "rms": round(math.sqrt(sum(v * v for v in samples) / len(samples)), 4),
            "sampleRate": RATE,
            "channels": 1,
            "bitsPerSample": 16,
            "sha256": hashlib.sha256(path.read_bytes()).hexdigest(),
        }
    (OUT / "manifest.json").write_text(json.dumps({"version": VERSION, "masterGain": MASTER_GAIN, "change": "Same V2 timbre and rhythms, 0.35 amplitude (-9.12 dB) for quieter native playback.", "timbre": "Higher-pitched breathy avian hoots; notification/preview only, no idle audio.", "license": "Original procedural audio created for Vabes; no external samples.", "sounds": results}, indent=2) + "\n", encoding="utf-8")
    print(json.dumps(results, indent=2))


if __name__ == "__main__":
    main()
