"""Register complete approved reference families; never publish incomplete rosters."""
import hashlib
import json
import re
from pathlib import Path
from PIL import Image

root = Path(__file__).resolve().parents[1]
pack = root / 'brand/agents/skin-families-v01'
manifest_path = pack / 'manifest.json'
manifest = json.loads(manifest_path.read_text(encoding='utf-8-sig'))
registry = json.loads((pack.parent / 'team-registry-v01.json').read_text(encoding='utf-8-sig'))
identities = {hero['id']: hero for hero in registry['characters']}
ids = [hero['id'] for hero in manifest['characters']]
if len(ids) != 9 or set(ids) != {hero['id'] for hero in registry['characters']}:
    raise ValueError('The manifest must retain exactly the canonical nine hero IDs')

new_families = {'space-raiders': 'Космические разбойники', 'elements': 'Стихийное бюро'}
short = {'aliens': 'Пришелец', 'robots': 'Робот', 'monsters': 'Монстр',
         'space-raiders': 'Космический разбойник', 'elements': 'Стихия'}
missing = [f'{family}/{hero_id}.png' for family in new_families for hero_id in ids
           if not (pack / family / (hero_id + '.png')).is_file()]
if missing:
    raise SystemExit('Families are not complete; nothing published: ' + ', '.join(missing))

# Fail before any write if an existing master unexpectedly changed.
for hero in manifest['characters']:
    for family, asset in hero['skins'].items():
        if family in new_families:
            continue
        if hashlib.sha256((pack / asset['file']).read_bytes()).hexdigest() != asset['sha256']:
            raise ValueError('Existing master changed: ' + asset['file'])

for hero in manifest['characters']:
    if identities[hero['id']].get('logoGlyph'):
        hero['letter'] = identities[hero['id']]['logoGlyph']
    for family in new_families:
        relative = f'{family}/{hero["id"]}.png'
        image_path = pack / relative
        content = image_path.read_bytes()
        with Image.open(image_path) as image:
            image.load()
            if image.format != 'PNG' or 'A' not in image.getbands():
                raise ValueError('A transparent PNG is required: ' + relative)
            alpha = image.getchannel('A')
            if alpha.getextrema()[0] != 0 or alpha.getbbox() is None:
                raise ValueError('Missing transparent canvas or empty image: ' + relative)
            width, height = image.size
            if min(width, height) < 256:
                raise ValueError('Reference is too small: ' + relative)
        hero['skins'][family] = {'file': relative, 'width': width, 'height': height,
            'transparent': True, 'bytes': len(content), 'sha256': hashlib.sha256(content).hexdigest()}

manifest['families'].update(new_families)
manifest.setdefault('familyPrompts', {}).update({
    family: f'{family}/prompts.json' for family in new_families
    if (pack / family / 'prompts.json').is_file()
})
gallery_path = pack / 'index.html'
gallery = gallery_path.read_text(encoding='utf-8-sig')
records = [{'id': family, 'label': label, 'short': short[family]}
           for family, label in manifest['families'].items()]
replacement = '// VABES_SKIN_FAMILIES_START\n    const families = ' + json.dumps(records, ensure_ascii=False, indent=6) + ';\n    // VABES_SKIN_FAMILIES_END'
gallery, count = re.subn(r'// VABES_SKIN_FAMILIES_START.*?// VABES_SKIN_FAMILIES_END',
                        lambda _: replacement, gallery, flags=re.S)
if count != 1:
    raise ValueError('Gallery family markers missing or duplicated')

manifest_path.write_text(json.dumps(manifest, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
gallery_path.write_text(gallery, encoding='utf-8')
print(f'Registered {len(manifest["families"])} complete families, {len(ids)} stable heroes')
