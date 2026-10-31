"""Replace only the problem cue with the owner's exact 1.000–7.000 s segment.

Approved V4 cues and previews are fingerprinted and never written by this script.
No playback, padding, pitch shifting, reordering or repetition is performed.
"""
from pathlib import Path
import hashlib
import json
import math

import numpy as np
import soundfile as sf
from scipy import signal

ROOT = Path(__file__).resolve().parent
SOUNDS = ROOT.parent / "sounds"
SOURCE_NAME = "audio_2026-10-31_23-36-04.ogg"
SOURCE_HASH = "7d3799898bb916e3e0832379053f75b89a122e189745ff12e1d9d11fd317c3ce"
START, END, RATE, PEAK = 1.000, 7.000, 22050, 0.065
PROTECTED = ["event.wav", "attention.wav", "vabes-natural-call-bright-v4.wav", "vabes-natural-call-soft-v4.wav"]


def digest(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def main():
    protected_before = {name: digest(SOUNDS / name) for name in PROTECTED}
    source = ROOT / "originals" / SOURCE_NAME
    if digest(source) != SOURCE_HASH:
        raise ValueError("The retained source recording changed")
    y, sr = sf.read(source, always_2d=True)
    mono = np.mean(y, axis=1)
    first, last = round(START * sr), round(END * sr)
    selected = mono[first:last]
    if len(selected) != round(6 * sr):
        raise ValueError("The exact six-second source window is unavailable")
    before_peak = float(np.max(np.abs(selected)))
    before_rms = float(np.sqrt(np.mean(selected * selected)))
    filtered = selected - np.mean(selected)
    sos = signal.butter(3, [150, 900], btype="bandpass", fs=sr, output="sos")
    filtered = signal.sosfiltfilt(sos, filtered)
    divisor = math.gcd(sr, RATE)
    processed = signal.resample_poly(filtered, RATE // divisor, sr // divisor)
    if len(processed) != 132300:
        raise ValueError("Unexpected output frame count")
    # Both fades are contained within the selected six seconds, with no padding.
    for duration, reverse in [(0.045, False), (0.080, True)]:
        frames = round(duration * RATE)
        fade = np.sin(np.linspace(0, math.pi / 2, frames)) ** 2
        if reverse:
            processed[-frames:] *= fade[::-1]
        else:
            processed[:frames] *= fade
    processed *= PEAK / np.max(np.abs(processed))
    output = SOUNDS / "alert.wav"
    sf.write(output, processed, RATE, subtype="PCM_16")
    preview = SOUNDS / "vabes-problem-1s-7s-v5.wav"
    preview.write_bytes(output.read_bytes())
    actual, actual_rate = sf.read(output)
    assert actual_rate == RATE and len(actual) == 132300 and actual.ndim == 1
    assert np.max(np.abs(actual)) <= 0.075
    assert actual[0] == 0 and actual[-1] == 0
    protected_after = {name: digest(SOUNDS / name) for name in PROTECTED}
    assert protected_after == protected_before
    assert digest(source) == SOURCE_HASH
    sound = {"file": "alert.wav", "durationSeconds": 6.0, "frames": 132300, "peak": round(float(np.max(np.abs(actual))), 8), "rms": round(float(np.sqrt(np.mean(actual * actual))), 8), "sampleRate": RATE, "channels": 1, "bitsPerSample": 16, "sha256": digest(output)}
    selection = {"file": SOURCE_NAME, "sha256": SOURCE_HASH, "startSeconds": START, "endSeconds": END, "endExclusive": True, "sourceSampleRate": sr, "sourceStartFrame": first, "sourceEndFrame": last, "sourceFrames": len(selected), "durationSeconds": 6.0, "highpassHz": 150, "lowpassHz": 900, "filterOrder": 3, "zeroPhase": True, "fadeInSeconds": 0.045, "fadeOutSeconds": 0.080, "paddingFrames": 0, "pitchShiftSemitones": 0, "repetitions": 0, "sourceSelectionPeak": before_peak, "sourceSelectionRms": before_rms, "peakReductionDb": round(20 * math.log10(float(np.max(np.abs(actual))) / before_peak), 2)}
    recipe = {"version": 5, "method": "The owner's exact original 1.000–7.000 second window, filtered and quieted without reordering, added silence or repeated calls.", "selection": selection, "sound": sound, "previewFile": preview.name, "preservedHashesBefore": protected_before, "preservedHashesAfter": protected_after, "sourceUnchanged": True, "noPlaybackPerformed": True}
    manifest_path = SOUNDS / "manifest.json"
    manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
    manifest["version"] = 5
    manifest["assetVersions"] = {"event": 4, "attention": 4, "alert": 5}
    manifest["method"] = "Owner-provided recordings; approved V4 event/attention cues preserved. Problem cue replaced with exact 1.000–7.000 second selection, six seconds total. Filtering, conservative gain and internal fades only; no pitch shift, added repetition or playback."
    manifest["selections"]["problem"] = selection
    manifest["sounds"]["alert"] = sound
    manifest["previews"]["problem"] = dict(sound, file=preview.name)
    manifest["preservedApprovedHashes"] = protected_after
    manifest["noPlaybackPerformed"] = True
    manifest_path.write_text(json.dumps(manifest, indent=2) + "\n", encoding="utf-8")
    (ROOT / "processing-recipe-v5.json").write_text(json.dumps(recipe, indent=2) + "\n", encoding="utf-8")
    print(json.dumps(recipe, indent=2))


if __name__ == "__main__":
    main()
