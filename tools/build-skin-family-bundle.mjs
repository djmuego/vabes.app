import fs from 'node:fs';

// Reuse the existing static preview delivery without restarting the dashboard.
export function buildSkinFamilySource() {
  const root = new URL('../brand/agents/skin-families-v01/', import.meta.url);
  const manifest = JSON.parse(fs.readFileSync(new URL('manifest.json', root), 'utf8'));
  const english = {aliens: 'Aliens', robots: 'Robots and androids', monsters: 'Friendly monsters', 'space-raiders':'Space raiders', elements:'Elemental bureau'};
  const short = {aliens:['Пришельцы','Aliens'],robots:['Роботы','Robots'],monsters:['Монстры','Monsters'],'space-raiders':['Разбойники','Raiders'],elements:['Стихии','Elements']};
  const families = Object.entries(manifest.families).map(([id, labelRu]) => ({id, labelRu, labelEn: english[id] || labelRu, shortRu:short[id]?.[0] || labelRu, shortEn:short[id]?.[1] || english[id] || labelRu}));
  const heroes = Object.fromEntries(manifest.characters.map(hero => [hero.id,
    Object.fromEntries(families.map(({id}) => [id, 'data:image/webp;base64,' +
      fs.readFileSync(new URL('web/' + id + '/' + hero.id + '.webp', root)).toString('base64')]))
  ]));
  return 'globalThis.VabesSkinFamiliesData=' + JSON.stringify({families, heroes}) + ';';
}
