"""Validate delivered files and loop boundaries without speaker playback."""
from pathlib import Path
import argparse
import hashlib
import json

import numpy as np
import soundfile as sf

ROOT = Path(__file__).resolve().parent
SOUNDS = ROOT.parent / 'sounds'


def main(require_originals=False):
    catalog = json.loads((SOUNDS / 'bank-catalog.json').read_text(encoding='utf-8'))
    expected = {f'{family}-{role}' for family in ['owl', 'system'] for role in ['event', 'attention', 'alert', 'success', 'flight']}
    assert len(catalog['entries']) == 10
    assert {entry['id'] for entry in catalog['entries']} == expected
    hashes = set()
    for entry in catalog['entries']:
        file = SOUNDS / entry['file']
        assert entry['file'] == f'library/{entry["id"]}.wav'
        info = sf.info(file)
        y, rate = sf.read(file)
        assert info.subtype == 'PCM_16' and info.channels == 1 and rate == 22050
        assert abs(y.mean()) < .0001 and not np.any(abs(y) >= .999)
        digest = hashlib.sha256(file.read_bytes()).hexdigest()
        assert digest == entry['sha256']
        assert abs(max(abs(y)) - entry['peak']) < .000002
        assert abs(np.sqrt(np.mean(y*y)) - entry['rms']) < .000002
        hashes.add(digest)
        if entry['role'] == 'flight':
            assert entry['loop'] is True
            assert 2 <= len(y)/rate <= 3 and .25 <= max(abs(y)) <= .35
            assert not np.any(y[:round(.02*rate)]) and not np.any(y[-round(.02*rate):])
            assert y[-1] == y[0] == 0 and .04 < np.sqrt(np.mean(y*y)) < .10
        else:
            assert entry['loop'] is False
            assert .4 <= len(y)/rate <= 1.2 and .55 <= max(abs(y)) <= .70
            assert .10 < np.sqrt(np.mean(y*y)) < .30
        assert entry['highFrequencyEnergyAbove4kFraction'] < .001
    assert len(hashes) == 10
    for role, bank_id in catalog['defaultByRole'].items():
        assert (SOUNDS / f'{role}.wav').read_bytes() == (SOUNDS / f'library/{bank_id}.wav').read_bytes()
    recipe = json.loads((ROOT / 'processing-recipe-v6.json').read_text(encoding='utf-8'))
    assert len({spec['sourceSha256'] for cue, spec in recipe['recipes'].items() if cue.startswith('owl-')}) == 5
    verified_sources = 0
    for cue, spec in recipe['recipes'].items():
        if cue.startswith('owl-'):
            original = ROOT / 'originals' / 'v6' / spec['source']
            if original.exists():
                assert hashlib.sha256(original.read_bytes()).hexdigest() == spec['sourceSha256']
                verified_sources += 1
            elif require_originals:
                raise AssertionError('Private source is required: ' + spec['source'])
            assert spec['pitchShiftSemitones'] == 0
    print(f'PASS: 10 distinct cues, {verified_sources}/5 available private source hashes verified, PCM16 mono22050, measured peak/RMS, no clipping, negligible DC, zero loop seams and matching defaults. No playback.')


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--require-originals', action='store_true')
    main(parser.parse_args().require_originals)
