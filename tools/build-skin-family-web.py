"""Build transparent runtime previews; keep the PNG masters unchanged."""
import hashlib
import json
from pathlib import Path
from PIL import Image

pack = Path(__file__).resolve().parents[1] / 'brand/agents/skin-families-v01'
manifest = json.loads((pack / 'manifest.json').read_text(encoding='utf-8'))
outputs = []
for hero in manifest['characters']:
    for family, asset in hero['skins'].items():
        source = pack / asset['file']
        if hashlib.sha256(source.read_bytes()).hexdigest() != asset['sha256']:
            raise ValueError(f'Master changed: {source}')
        target = pack / 'web' / family / (hero['id'] + '.webp')
        target.parent.mkdir(parents=True, exist_ok=True)
        with Image.open(source) as image:
            image = image.convert('RGBA')
            image.thumbnail((640, 640), Image.Resampling.LANCZOS)
            image.save(target, format='WEBP', quality=84, method=6)
        outputs.append({'heroId': hero['id'], 'family': family,
                        'source': asset['file'], 'sourceSha256': asset['sha256'],
                        'file': target.relative_to(pack).as_posix(),
                        'bytes': target.stat().st_size})
(pack / 'web/manifest.json').write_text(json.dumps({
    'schemaVersion': 1, 'kind': 'static-reference', 'maxDimension': 640,
    'assets': outputs
}, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
print(f'{len(outputs)} transparent previews: {sum(a["bytes"] for a in outputs):,} bytes')
