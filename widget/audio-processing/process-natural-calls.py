"""Prepare quiet Vabes cues from the two owner-supplied recordings.

No playback, looping, voice generation or pitch shifting is performed.
"""
from pathlib import Path
import hashlib
import json
import math
import shutil

import numpy as np
import soundfile as sf
from scipy import signal

ROOT = Path(__file__).resolve().parent
OUTPUT = ROOT.parent / "sounds"
RATE = 22050

SELECTIONS = {
    "bright": {
        "file": "audio_2026-10-31_23-33-12.ogg",
        "sha256": "d665f77629b0661869ffb5c107f9c23651c541073df7ebe6b6de19a5854d5d10",
        "start": 0.80, "end": 1.49,
        "highpassHz": 450, "lowpassHz": 3300,
        "fadeInSeconds": 0.040, "fadeOutSeconds": 0.060,
    },
    "soft": {
        "file": "audio_2026-10-31_23-36-04.ogg",
        "sha256": "7d3799898bb916e3e0832379053f75b89a122e189745ff12e1d9d11fd317c3ce",
        "start": 6.26, "end": 6.70,
        "highpassHz": 150, "lowpassHz": 900,
        "fadeInSeconds": 0.035, "fadeOutSeconds": 0.055,
    },
}


def metrics(y):
    return {
        "durationSeconds": round(len(y) / RATE, 4),
        "peak": round(float(np.max(np.abs(y))), 6),
        "rms": round(float(np.sqrt(np.mean(y * y))), 6),
    }


def gain_to_peak(y, peak):
    largest = np.max(np.abs(y))
    if largest <= 0:
        raise ValueError("Source selection is silent")
    return y * (peak / largest)


def process(spec):
    path = ROOT / "originals" / spec["file"]
    if hashlib.sha256(path.read_bytes()).hexdigest() != spec["sha256"]:
        raise ValueError("The retained original changed: " + spec["file"])
    original, sr = sf.read(path, always_2d=True)
    mono = np.mean(original, axis=1)
    selected = mono[round(spec["start"] * sr):round(spec["end"] * sr)]
    raw_peak = float(np.max(np.abs(selected)))
    raw_rms = float(np.sqrt(np.mean(selected * selected)))
    y = selected - np.mean(selected)
    # Broad gentle filtering preserves the original call's natural pitch contour.
    sos = signal.butter(3, [spec["highpassHz"], spec["lowpassHz"]], btype="bandpass", fs=sr, output="sos")
    y = signal.sosfiltfilt(sos, y)
    common = math.gcd(sr, RATE)
    y = signal.resample_poly(y, RATE // common, sr // common)
    for seconds, reverse in [(spec["fadeInSeconds"], False), (spec["fadeOutSeconds"], True)]:
        length = min(len(y), round(seconds * RATE))
        fade = np.sin(np.linspace(0, math.pi / 2, length)) ** 2
        if reverse:
            y[-length:] *= fade[::-1]
        else:
            y[:length] *= fade
    y = gain_to_peak(y, 0.065)
    # Brief silent boundaries prevent a click on immediate notification playback.
    y = np.pad(y, (round(0.020 * RATE), round(0.030 * RATE)))
    report = dict(spec)
    report.update(metrics(y))
    report.update({"sourceSelectionPeak": round(raw_peak, 6), "sourceSelectionRms": round(raw_rms, 6), "peakReductionDb": round(20 * math.log10(0.065 / raw_peak), 2), "pitchShiftSemitones": 0})
    return y, report


def write(name, y):
    path = OUTPUT / name
    sf.write(path, y, RATE, subtype="PCM_16")
    actual, actual_rate = sf.read(path)
    assert actual_rate == RATE and np.max(np.abs(actual)) < 0.09
    assert not np.any(actual[:220]) and not np.any(actual[-220:])
    report = metrics(actual)
    report.update({"file": name, "sha256": hashlib.sha256(path.read_bytes()).hexdigest(), "sampleRate": RATE, "channels": 1, "bitsPerSample": 16})
    return report


def main():
    OUTPUT.mkdir(parents=True, exist_ok=True)
    calls, selections, previews = {}, {}, {}
    for key, spec in SELECTIONS.items():
        calls[key], selections[key] = process(spec)
        previews[key] = write("vabes-natural-call-" + key + "-v4.wav", calls[key])
    runtime = {
        "event": gain_to_peak(calls["bright"], 0.055),
        "attention": gain_to_peak(calls["soft"], 0.065),
        "alert": np.concatenate([gain_to_peak(calls["soft"], 0.075), np.zeros(round(0.08 * RATE)), gain_to_peak(calls["soft"], 0.075)]),
    }
    sounds = {}
    for kind, y in runtime.items():
        sounds[kind] = write(kind + ".wav", y)
        shutil.copy2(OUTPUT / (kind + ".wav"), OUTPUT / (kind + "-v4.wav"))
    report = {"version": 4, "method": "Owner-provided recordings: short selections, gentle bandpass filtering, resampling, rounded fades and conservative gain. No synthesis, pitch shift, siren or ambient playback.", "provenance": "The two source OGG files were supplied by the owner for this edit. Originals retained unchanged; source animal identity and perceived quality have not been independently auditioned.", "selections": selections, "previews": previews, "sounds": sounds, "auditioned": False, "noPlaybackPerformed": True}
    (OUTPUT / "manifest.json").write_text(json.dumps(report, indent=2) + "\n", encoding="utf-8")
    (ROOT / "processing-recipe-v4.json").write_text(json.dumps(report, indent=2) + "\n", encoding="utf-8")
    print(json.dumps(report, indent=2))


if __name__ == "__main__":
    main()
