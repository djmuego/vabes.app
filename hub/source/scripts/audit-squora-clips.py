"""Measure the shipped fictional cuts and optionally apply bounded playback profiles.

The original MP3 banks and every cut boundary stay unchanged. No voice service,
browser speech, microphone, or playback is used by this offline audit.
"""
from pathlib import Path
import argparse
import hashlib
import json
import math

import numpy as np
import soundfile as sf
from scipy.signal import butter, correlate, find_peaks, resample, sosfilt

ROOT = Path(__file__).resolve().parents[1]
CATALOG = ROOT / 'src/assets/city-voice/catalog.json'
ASSETS = ROOT / 'src/assets/squora'
TARGET_HZ = {'01-vabes': 290, '02-bid': 275, '03-ada': 335, '04-ori': 320,
             '05-evi': 345, '06-sofa': 330, '07-pip': 390, '08-patch': 375, '09-adam': 300}
NAMES = dict(zip(TARGET_HZ, ['Vabes', 'Bik', 'Ada', 'Ori', 'Evi', 'Sofa', 'Pip', 'Patch', 'Adam']))
PEAK_CAP = 10 ** (-4 / 20)
BUS_GAIN = .57


def db(value):
    return float(20 * np.log10(max(float(value), 1e-9)))


def metrics(samples, rate):
    width = round(.020 * rate)
    frames = [np.sqrt(np.mean(samples[i:i+width] ** 2)) for i in range(0, len(samples)-width+1, width)]
    return {'rmsDbFS': round(db(np.sqrt(np.mean(samples ** 2))), 3),
            'peakDbFS': round(db(np.max(np.abs(samples))), 3),
            'quietFrameFraction': round(float(np.mean(np.asarray(frames) < 10 ** (-45/20))), 3)}


def estimate_pitch(samples, rate):
    """Autocorrelation estimate only; it is not a listening or gender assessment."""
    filtered = sosfilt(butter(3, 80, fs=rate, btype='highpass', output='sos'), samples)
    width = round(.045 * rate)
    pitches = []
    for i in range(0, len(filtered)-width+1, round(.012 * rate)):
        frame = filtered[i:i+width] * np.hanning(width)
        if db(np.sqrt(np.mean(frame ** 2))) < -42:
            continue
        ac = correlate(frame, frame, method='fft')[width-1:]
        ac /= max(ac[0], 1e-15)
        low, high = int(rate / 950), int(rate / 75)
        peaks, _ = find_peaks(ac[low:high])
        peaks += low
        if not len(peaks):
            continue
        candidates = peaks[(ac[peaks] >= max(ac[peaks]) * .9) & (ac[peaks] > .35)]
        if len(candidates):
            pitches.append(rate / candidates[0])
    return float(np.median(pitches)) if pitches else None


def shifted(samples, playback_rate):
    return resample(samples, max(1, round(len(samples) / playback_rate)))


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--apply', action='store_true')
    options = parser.parse_args()
    catalog = json.loads(CATALOG.read_text('utf-8-sig'))
    manifest = json.loads((ASSETS / 'manifest.json').read_text('utf-8-sig'))
    untouched = [entry.copy() for entry in catalog['clips'] if entry.get('source') != 'user-recording']
    report = {'schema': 2, 'count': 0, 'measurement': 'Decoded mono PCM; 20 ms quiet frames below -45 dBFS; autocorrelation F0 estimate, not listening.',
              'targetRmsDbFS': -20, 'gainCap': 2.2, 'peakCapDbFS': -4,
              'quietPreset': {'volume': .24, 'busGain': BUS_GAIN, 'baseAttenuationDb': db(.24 * BUS_GAIN)},
              'audition': {'referenceVolume': 1, 'quietVersionVolume': .24, 'heroes': []}, 'heroes': {}}
    audition = []
    cursor = 0.0
    output_rate = 24000
    for hero, target in TARGET_HZ.items():
        bank = ASSETS / f'{hero}.mp3'
        samples, rate = sf.read(bank)
        assert rate == output_rate and samples.ndim == 1
        entries = [entry for entry in catalog['clips'] if entry.get('source') == 'user-recording' and entry.get('live') and entry['heroId'] == hero]
        assert [[entry['start'], entry['duration']] for entry in entries] == manifest[hero], hero
        rows, rendered = [], []
        for index, entry in enumerate(entries):
            start, duration = entry['start'], entry['duration']
            assert start >= 0 and .18 <= duration <= 1.15 and start + duration <= len(samples)/rate + .025
            cut = samples[round(start*rate):round((start+duration)*rate)]
            before = metrics(cut, rate)
            assert before['rmsDbFS'] > -45 and before['peakDbFS'] < -.1, (hero, index, before)
            pitch = estimate_pitch(cut, rate)
            pitch_rate = round(min(1.48, max(1.06, target / pitch if pitch else 1.2)), 4)
            scene_rate = min(pitch_rate * 1.06, max(1, duration / .18))
            voiced = shifted(cut, scene_rate)
            worst_peak = max(np.max(np.abs(cut)), np.max(np.abs(shifted(cut, pitch_rate))), np.max(np.abs(voiced)))
            gain = math.floor(min(2.2, 10 ** (-20/20) / np.sqrt(np.mean(cut**2)), PEAK_CAP / worst_peak) * 10000) / 10000
            after = metrics(voiced * gain, rate)
            assert gain <= 2.2 and after['peakDbFS'] <= -3.999 and after['rmsDbFS'] >= -24
            if options.apply:
                entry['pitchRate'], entry['gain'] = pitch_rate, gain
            else:
                assert entry.get('pitchRate') == pitch_rate and entry.get('gain') == gain, f'Stale profile: {hero}/{index+1}'
            rows.append({'clip': index+1, 'start': start, 'duration': duration, 'before': before,
                         'estimatedMedianF0Hz': round(pitch, 1) if pitch else None, 'pitchRate': pitch_rate, 'gain': gain,
                         'afterProfile': after, 'quietPresetRmsDbFS': round(after['rmsDbFS'] + db(.24 * BUS_GAIN), 3),
                         'quietPresetPeakDbFS': round(after['peakDbFS'] + db(.24 * BUS_GAIN), 3)})
            rendered.append(voiced * gain * BUS_GAIN)
        low = min(range(len(rows)), key=lambda i: rows[i]['estimatedMedianF0Hz'] or 999)
        other = next(i for i in range(len(rows)) if i != low)
        start_at = cursor
        for index in [other, low]:
            audition.append(rendered[index]); cursor += len(rendered[index])/output_rate
            audition.append(np.zeros(round(.35 * output_rate))); cursor += .35
        audition.append(np.zeros(round(.65 * output_rate))); cursor += .65
        report['audition']['heroes'].append({'name': NAMES[hero], 'id': hero, 'start': round(start_at, 3), 'end': round(cursor, 3), 'clips': [other+1, low+1]})
        report['heroes'][hero] = {'file': bank.name, 'sha256': hashlib.sha256(bank.read_bytes()).hexdigest(),
                                 'sampleRate': rate, 'fileDuration': len(samples)/rate, 'liveClips': len(rows), 'clips': rows}
        report['count'] += len(rows)
    assert untouched == [entry for entry in catalog['clips'] if entry.get('source') != 'user-recording']
    if options.apply:
        CATALOG.write_text(json.dumps(catalog, ensure_ascii=False, indent=2) + '\n', 'utf-8')
        (ASSETS / 'audit-v02.json').write_text(json.dumps(report, ensure_ascii=False, indent=2) + '\n', 'utf-8')
        audio = np.concatenate(audition)
        sf.write(ASSETS / 'audition-nine-heroes-v02.wav', audio, output_rate, subtype='PCM_16')
        sf.write(ASSETS / 'audition-nine-heroes-quiet24-v02.wav', audio * .24, output_rate, subtype='PCM_16')
    all_clips = [clip for hero in report['heroes'].values() for clip in hero['clips']]
    print(json.dumps({'clips': report['count'], 'profilesApplied': options.apply,
                      'quietRmsRangeDbFS': [min(c['quietPresetRmsDbFS'] for c in all_clips), max(c['quietPresetRmsDbFS'] for c in all_clips)],
                      'quietPeakRangeDbFS': [min(c['quietPresetPeakDbFS'] for c in all_clips), max(c['quietPresetPeakDbFS'] for c in all_clips)],
                      'auditionSeconds': round(cursor, 3), 'originalsUnchanged': True}, ensure_ascii=False))


if __name__ == '__main__':
    main()
