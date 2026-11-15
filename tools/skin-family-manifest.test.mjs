import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {buildSkinFamilySource} from './build-skin-family-bundle.mjs';
import vm from 'node:vm';

const pack = new URL('../brand/agents/skin-families-v01/', import.meta.url);
const manifest = JSON.parse(fs.readFileSync(new URL('manifest.json', pack), 'utf8'));
const families = ['aliens', 'robots', 'monsters', 'space-raiders', 'elements'];

test('five full families retain nine stable identities and exact PNG masters', () => {
  const registry = JSON.parse(fs.readFileSync(new URL('../team-registry-v01.json', pack), 'utf8'));
  assert.deepEqual(Object.keys(manifest.families), families);
  assert.equal(manifest.characters.length, 9);
  assert.deepEqual(new Set(manifest.characters.map(hero=>hero.id)), new Set(registry.characters.map(hero=>hero.id)));
  assert.equal(manifest.characters.find(hero=>hero.id==='04-ori').letter, '.');
  for (const hero of manifest.characters) for (const family of families) {
    const asset = hero.skins[family];
    assert.equal(asset.file, family+'/'+hero.id+'.png');
    const bytes = fs.readFileSync(new URL(asset.file, pack));
    assert.equal(bytes.length, asset.bytes);
    assert.equal(createHash('sha256').update(bytes).digest('hex'), asset.sha256);
    assert.equal(asset.transparent, true);
  }
});

test('the runtime bundle contains every compressed family/hero pair', () => {
  const context = vm.createContext({});
  vm.runInContext(buildSkinFamilySource(), context);
  const data = context.VabesSkinFamiliesData;
  assert.deepEqual(Array.from(data.families,x=>x.id), families);
  assert.ok(data.families.every(family=>family.labelEn && family.shortEn && family.labelRu && family.shortRu));
  for (const hero of manifest.characters) for (const family of families) {
    const bytes = fs.readFileSync(new URL('web/'+family+'/'+hero.id+'.webp',pack));
    assert.equal(data.heroes[hero.id][family], 'data:image/webp;base64,'+bytes.toString('base64'));
  }
});

test('the gallery only exposes one global family switch for the whole roster', () => {
  const gallery = fs.readFileSync(new URL('index.html',pack),'utf8');
  for (const family of families) assert.ok(gallery.includes('"'+family+'"'));
  assert.doesNotMatch(gallery,/choice\(hero\.id|Облик персонажа \$\{hero\.name\}/);
  assert.match(gallery,/for \(const card of cards\)/);
  assert.match(gallery,/if \(!compare\) card\.family = mode/);
  assert.match(gallery,/href="\.\.\/3d\/robots\/v01\/index\.html"/);
  assert.ok(fs.existsSync(new URL('../3d/robots/v01/index.html',pack)));
});
