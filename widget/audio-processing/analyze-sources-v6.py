"""Inspect the five private owner recordings without device playback."""
from pathlib import Path
import json
import shutil
import hashlib

import numpy as np
import soundfile as sf
from scipy import signal
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parent
PRIVATE = ROOT / 'originals' / 'v6'
NAMES = [
    'audio_2026-11-01_02-16-10.ogg',
    'audio_2026-11-01_02-16-07.ogg',
    'audio_2026-11-01_02-16-00.ogg',
    'audio_2026-11-01_02-15-46.ogg',
    'audio_2026-10-31_23-33-12.ogg',
]


def main():
    PRIVATE.mkdir(parents=True, exist_ok=True)
    image = Image.new('RGB', (1500, 1200), '#f4f1e9')
    draw = ImageDraw.Draw(image)
    font = ImageFont.truetype('C:/Windows/Fonts/arial.ttf', 17)
    small = ImageFont.truetype('C:/Windows/Fonts/arial.ttf', 13)
    report = []
    for index, name in enumerate(NAMES):
        p = PRIVATE / name
        if not p.exists():
            shutil.copy2(Path.home() / 'Downloads' / 'Telegram Desktop' / name, p)
        raw, sr = sf.read(p, always_2d=True)
        x = raw.mean(axis=1)
        filtered = signal.sosfiltfilt(signal.butter(3, [130, 4000], fs=sr, btype='bandpass', output='sos'), x)
        hop = int(sr * .025)
        n = len(filtered) // hop
        rms = np.sqrt(np.mean(filtered[:n * hop].reshape(n, hop) ** 2, axis=1))
        active = rms > max(.007, rms.max() * .17)
        # Join short gaps inside one natural call, not separate birdsong bouts.
        for k in range(1, len(active) - 3):
            if active[k - 1] and not active[k] and np.any(active[k:k + 4]):
                j = k + np.flatnonzero(active[k:k + 4])[0]
                active[k:j] = True
        edges = np.diff(np.pad(active.astype(int), (1, 1)))
        regions = []
        for a, b in zip(np.flatnonzero(edges == 1), np.flatnonzero(edges == -1)):
            start, end = a * .025, b * .025
            if end - start < .075:
                continue
            y = filtered[int(start * sr):int(end * sr)]
            f, psd = signal.welch(y, sr, nperseg=min(len(y), 4096))
            band = (f >= 130) & (f <= 3500)
            dominant = f[band][np.argmax(psd[band])]
            regions.append({'start': round(start, 3), 'end': round(end, 3), 'duration': round(end-start, 3), 'rms': round(float(np.sqrt(np.mean(y*y))), 5), 'dominantHz': round(float(dominant))})
        report.append({'index': index + 1, 'file': name, 'sha256': hashlib.sha256(p.read_bytes()).hexdigest(), 'duration': len(x) / sr, 'sampleRate': sr, 'regions': regions})
        top = index * 240
        draw.text((18, top + 7), f'{index + 1}. {name}  |  {len(x)/sr:.3f} s', fill='#252523', font=font)
        xx, yy, width, height = 50, top + 42, 1415, 65
        draw.rectangle((xx, yy, xx + width, yy + height), fill='#ffffff')
        bins = np.array_split(x, width)
        scale = max(np.max(np.abs(x)), .001)
        for k, chunk in enumerate(bins):
            if len(chunk):
                draw.line((xx+k, yy+height/2-float(chunk.max())/scale*height*.46, xx+k, yy+height/2-float(chunk.min())/scale*height*.46), fill='#546d65')
        f, t, z = signal.stft(filtered, sr, nperseg=1024, noverlap=768)
        keep = f <= 4000
        db = 20 * np.log10(np.maximum(abs(z[keep]), 1e-8))
        values = np.clip((db - max(float(db.max()) - 70, -90)) / 70, 0, 1)
        rgb = np.stack([values * 220 + 15, values**1.5 * 170 + 20, (1-values) * 60 + values * 80 + 20], axis=-1).astype('uint8')
        spec = Image.fromarray(rgb[::-1]).resize((width, 100))
        image.paste(spec, (xx, top + 113))
        for sec in np.arange(0, len(x)/sr, .5 if len(x)/sr < 5 else 1):
            draw.text((xx + sec/(len(x)/sr)*width, top+215), f'{sec:g}', fill='#3a3a36', font=small)
    image.save(PRIVATE / 'source-analysis-v6.png')
    (PRIVATE / 'source-analysis-v6.json').write_text(json.dumps(report, ensure_ascii=False, indent=2), encoding='utf-8')
    print(json.dumps(report, ensure_ascii=False, indent=2))


if __name__ == '__main__':
    main()
