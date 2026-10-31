"""Build ten Vabes cues from private recordings and original synthesized tones.

No audio device, playback process, network call, or system-volume API is used.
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
PRIVATE = ROOT / 'originals' / 'v6'
OUTPUT = ROOT.parent / 'sounds'
LIBRARY = OUTPUT / 'library'
RATE = 22050
ROLES = ['event', 'attention', 'alert', 'success', 'flight']
ROLE_NAMES = {
    'event': {'ru': 'Событие', 'en': 'Event'},
    'attention': {'ru': 'Нужен человек', 'en': 'Needs you'},
    'alert': {'ru': 'Проблема', 'en': 'Problem'},
    'success': {'ru': 'Готово', 'en': 'Success'},
    'flight': {'ru': 'Полёт', 'en': 'Flight'},
}
SELECTIONS = {
    'event': {'file': 'audio_2026-10-31_23-33-12.ogg', 'start': .805, 'end': 1.435, 'band': [320, 3250], 'peak': .58, 'padding': [.025, .045], 'fade': [.035, .060], 'why': 'Короткий высокий щебет: нейтральное событие, без длинного хвоста.'},
    'attention': {'file': 'audio_2026-11-01_02-16-10.ogg', 'start': 1.56, 'end': 2.52, 'band': [140, 2500], 'peak': .64, 'padding': [.025, .045], 'fade': [.040, .085], 'why': 'Один протяжный низкий зов с естественным колебанием: приглашение владельцу.'},
    'alert': {'file': 'audio_2026-11-01_02-16-07.ogg', 'start': 1.94, 'end': 2.66, 'band': [150, 2600], 'peak': .67, 'padding': [.025, .055], 'fade': [.025, .080], 'why': 'Более собранная пульсирующая фраза, отдельная от приглашения; короткий проблемный сигнал вместо прежних шести секунд.'},
    'success': {'file': 'audio_2026-11-01_02-16-00.ogg', 'start': 6.69, 'end': 7.61, 'band': [240, 3100], 'peak': .61, 'padding': [.025, .055], 'fade': [.040, .100], 'why': 'Светлая трель около 760 Гц: подтверждённый результат, без победной фанфары.'},
    'flight': {'file': 'audio_2026-11-01_02-15-46.ogg', 'start': 14.16, 'end': 16.26, 'band': [130, 1700], 'peak': .30, 'padding': [.20, .30], 'fade': [.100, .140], 'why': 'Низкая последовательность коротких естественных фраз с промежутками; петля тише событий и с бесшумным стыком.'},
}


def fade(y, attack, release):
    y = y.copy()
    for seconds, reverse in [(attack, False), (release, True)]:
        length = min(len(y), round(seconds * RATE))
        ramp = np.sin(np.linspace(0, math.pi / 2, length)) ** 2
        if reverse:
            y[-length:] *= ramp[::-1]
        else:
            y[:length] *= ramp
    return y


def remove_noise(x, sr):
    # A low-energy profile attenuates stationary noise without erasing breath.
    _, _, z = signal.stft(x, sr, nperseg=1024, noverlap=768)
    power = abs(z) ** 2
    energy = power.sum(axis=0)
    quiet = energy <= np.quantile(energy, .25)
    profile = np.median(power[:, quiet], axis=1, keepdims=True)
    gain = np.sqrt(np.maximum(.30, 1 - .60 * profile / np.maximum(power, 1e-14)))
    _, clean = signal.istft(z * gain, sr, nperseg=1024, noverlap=768)
    return clean[:len(x)]


def gentle_compress(y):
    peak = np.max(np.abs(y))
    if peak < 1e-8:
        raise ValueError('Silent selection')
    y = y * (.8 / peak)
    alpha = math.exp(-1 / (RATE * .012))
    envelope = np.sqrt(signal.lfilter([1-alpha], [1, -alpha], y*y) + 1e-10)
    gain = np.minimum(1, (np.maximum(envelope, .18) / .18) ** (1/2.1 - 1))
    # Smooth the gain so the compressor does not introduce a hard boundary.
    gain = signal.sosfiltfilt(signal.butter(2, 35, fs=RATE, output='sos'), gain)
    return y * gain


def owl_cue(role, spec):
    source = PRIVATE / spec['file']
    raw, sr = sf.read(source, always_2d=True)
    mono = raw.mean(axis=1)
    mono -= mono.mean()
    filtered = signal.sosfiltfilt(signal.butter(3, spec['band'], fs=sr, btype='bandpass', output='sos'), mono)
    filtered = remove_noise(filtered, sr)
    selected = filtered[round(spec['start']*sr):round(spec['end']*sr)]
    divisor = math.gcd(sr, RATE)
    y = signal.resample_poly(selected, RATE//divisor, sr//divisor)
    if role == 'event':
        # Keep the natural upper call, soften its hiss and high harmonics.
        y = signal.sosfiltfilt(signal.butter(4, 2800, fs=RATE, output='sos'), y)
    y = gentle_compress(y)
    y = fade(y, *spec['fade'])
    y = np.pad(y, (round(spec['padding'][0]*RATE), round(spec['padding'][1]*RATE)))
    y *= spec['peak'] / np.max(np.abs(y))
    provenance = {'source': spec['file'], 'sourceSha256': hashlib.sha256(source.read_bytes()).hexdigest(), 'startSeconds': spec['start'], 'endSeconds': spec['end'], 'highpassHz': spec['band'][0], 'lowpassHz': spec['band'][1], 'extraHighHarmonicSofteningHz': 2800 if role == 'event' else None, 'pitchShiftSemitones': 0, 'compressionRatio': 2.1, 'fadeSeconds': spec['fade'], 'paddingSeconds': spec['padding'], 'selectionReasonRu': spec['why']}
    return y, provenance


def bell(frequency, duration, amplitude=1.0):
    t = np.arange(round(duration * RATE)) / RATE
    # Fundamental with two restrained harmonics, no square/sawtooth edges.
    carrier = np.sin(2*np.pi*frequency*t) + .115*np.sin(2*np.pi*frequency*2*t+.14) + .025*np.sin(2*np.pi*frequency*3*t)
    env = (1 - np.exp(-t/.018)) * np.exp(-t/(duration*.38))
    env *= np.sin(np.pi*np.minimum(1, t/duration)) ** .45
    return amplitude * carrier * env


def system_cue(role):
    specs = {
        'event': (.52, [(0, 659.255, .43, 1.0)], .59),
        'attention': (.93, [(0, 523.251, .38, .9), (.34, 783.991, .49, 1.0)], .63),
        'alert': (1.02, [(0, 440, .31, .90), (.28, 587.33, .32, 1), (.57, 440, .35, .92)], .66),
        'success': (1.09, [(0, 523.251, .43, .9), (.18, 659.255, .43, 1), (.36, 783.991, .57, 1)], .61),
    }
    if role == 'flight':
        y = np.zeros(round(2.6*RATE))
        rng = np.random.default_rng(20261101)
        for start, duration, base in [(.28, .66, 330), (1.48, .71, 294)]:
            t = np.arange(round(duration*RATE))/RATE
            frequency = base + 12*np.sin(np.pi*t/duration)
            phase = np.cumsum(2*np.pi*frequency/RATE)
            noise = signal.sosfilt(signal.butter(2, [250, 1550], fs=RATE, btype='bandpass', output='sos'), rng.normal(size=len(t)))
            breath = np.sin(np.pi*t/duration)**2
            part = (.78*np.sin(phase) + .10*np.sin(phase*2) + .27*noise) * breath
            offset = round(start*RATE)
            y[offset:offset+len(part)] += part
        y = fade(y, .080, .100)
        y *= .29/np.max(np.abs(y))
        return y, {'composition': 'Original two airy rounded pulses with deterministic filtered noise and silent breathing gaps; no sampled system sound.'}
    duration, notes, target = specs[role]
    y = np.zeros(round(duration*RATE))
    for start, frequency, length, amplitude in notes:
        part = bell(frequency, length, amplitude)
        offset = round((start+.025)*RATE)
        count = min(len(part), len(y)-offset)
        y[offset:offset+count] += part[:count]
    y = fade(y, .020, .080)
    y *= target/np.max(np.abs(y))
    return y, {'composition': 'Original sine-bell score with restrained harmonics, exponential decays and raised-cosine fades.', 'notes': [{'startSeconds':start+.025,'frequencyHz':freq,'durationSeconds':length} for start,freq,length,_ in notes]}


def meters(file):
    y, rate = sf.read(file)
    frames = len(y)
    window = max(1, round(.025*rate))
    frame_rms = np.array([np.sqrt(np.mean(y[i:i+window]**2)) for i in range(0,frames,window)])
    active = np.abs(y) > .02
    peak = float(np.max(np.abs(y)))
    rms = float(np.sqrt(np.mean(y*y)))
    f, psd = signal.welch(y, rate, nperseg=min(2048,frames))
    total = float(np.sum(psd))
    return {'durationSeconds':round(frames/rate,6),'frames':frames,'sampleRate':rate,'channels':1,'bitsPerSample':16,'peak':round(peak,6),'peakDbFS':round(20*math.log10(peak),2),'rms':round(rms,6),'rmsDbFS':round(20*math.log10(rms),2),'activeRms':round(float(np.sqrt(np.mean(y[active]**2))),6),'peak25msRms':round(float(frame_rms.max()),6),'dcOffset':round(float(y.mean()),8),'boundaryStart':float(y[0]),'boundaryEnd':float(y[-1]),'clippedSamples':int(np.sum(np.abs(y)>=.999)),'highFrequencyEnergyAbove4kFraction':round(float(np.sum(psd[f>=4000]))/max(total,1e-12),6),'sha256':hashlib.sha256(file.read_bytes()).hexdigest()}


def main():
    LIBRARY.mkdir(parents=True, exist_ok=True)
    entries = []
    recipes = {}
    for family in ['owl', 'system']:
        for role in ROLES:
            cue_id = f'{family}-{role}'
            y, provenance = owl_cue(role, SELECTIONS[role]) if family == 'owl' else system_cue(role)
            target = LIBRARY / f'{cue_id}.wav'
            sf.write(target, y, RATE, subtype='PCM_16')
            measured = meters(target)
            entry = {'id':cue_id,'family':family,'role':role,'name':{'ru':f'{"Сова" if family=="owl" else "Система"} · {ROLE_NAMES[role]["ru"]}','en':f'{"Owl" if family=="owl" else "System"} · {ROLE_NAMES[role]["en"]}'},'file':f'library/{cue_id}.wav','loop':role=='flight',**measured}
            entries.append(entry)
            recipes[cue_id] = provenance
            if family == 'owl':
                shutil.copyfile(target, OUTPUT / f'{role}.wav')
    defaults = {role:f'owl-{role}' for role in ROLES}
    catalog = {'version':6,'sampleRate':RATE,'channels':1,'bitsPerSample':16,'roles':ROLES,'roleNames':ROLE_NAMES,'defaultByRole':defaults,'entries':entries,'playbackPolicy':{'flight':'Loop only while actual flight is active. Stop on landing, cancellation, hidden state or reduced motion; never leave a flight loop running at rest.','notifications':'One cue per new relevant event; never autoplay on application startup.'},'noPlaybackPerformed':True,'perceptualAuditionCompleted':False}
    (OUTPUT / 'bank-catalog.json').write_text(json.dumps(catalog,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
    recipe = {'version':6,'privateOriginalDirectory':'originals/v6/','format':'PCM16 mono 22050 Hz','method':'Natural source contours, no pitch shift or cloned owl synthesis; gentle filtering/noise attenuation/compression; original system tones composed locally.','auditionLimitation':'The model input does not support audio; no loudspeaker playback was performed. Signal analysis and all metering are verified; final perceptual audition is pending.','recipes':recipes,'metering':{entry['id']:{k:v for k,v in entry.items() if k not in ['name','family','role','file']} for entry in entries}}
    (ROOT / 'processing-recipe-v6.json').write_text(json.dumps(recipe,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
    (OUTPUT / 'manifest.json').write_text(json.dumps({'version':6,'bankCatalog':'bank-catalog.json','defaults':defaults,'sounds':{role:{'file':f'{role}.wav',**meters(OUTPUT/f'{role}.wav')} for role in ROLES},'noPlaybackPerformed':True,'perceptualAuditionCompleted':False},ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
    print(json.dumps([{k:entry[k] for k in ['id','durationSeconds','peak','rms','rmsDbFS','activeRms','dcOffset','highFrequencyEnergyAbove4kFraction']} for entry in entries],indent=2))


if __name__ == '__main__':
    main()
