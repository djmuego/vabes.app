/* Display professions derive from the shared identity registry. Runtime job identities are not migrated. */
import fs from 'node:fs';
const registry=JSON.parse(fs.readFileSync(new URL('../brand/agents/team-registry-v01.json',import.meta.url),'utf8'));
export const ATELIER_PROFESSIONS=[...registry.characters].sort((a,b)=>a.logoOrder-b.logoOrder).map(c=>({...c,heroId:c.id,id:c.identityId,appearance:c.compatibilityTheme,art:'/assets/team/'+c.id+'.svg',accent:c.identityId==='ada'?'cyan':c.identityId==='evi'||c.identityId==='patch'?'lilac':c.identityId==='pip'?'mint':c.identityId==='sofa'?'indigo':'gold',linesEn:[c.nameEn+'. My focus is '+c.roleEn.toLowerCase()+'.','I help with '+c.skillsEn.join(', ').toLowerCase()+'.'],linesRu:[c.nameRu+'. Моя зона — '+c.roleRu.toLowerCase()+'.','Помогаю: '+c.skillsRu.join(', ').toLowerCase()+'.']}));

export function professionById(id) {
  return ATELIER_PROFESSIONS.find(p => p.id === id) ?? null;
}

export function professionByAppearance(appearance) {
  return ATELIER_PROFESSIONS.find(p => p.appearance === appearance) ?? null;
}

/** Pick a zone line without repeating until the pool is exhausted, then reset. */
export function pickProfessionLine(profession, lang, usedIds = new Set()) {
  if (!profession) return { line: '', nextUsed: usedIds };
  const pool = (lang === 'ru' ? profession.linesRu : profession.linesEn).map((text, i) => ({ id: `${profession.id}:${i}`, text }));
  const remaining = pool.filter(entry => !usedIds.has(entry.id));
  const pickFrom = remaining.length ? remaining : pool;
  const choice = pickFrom[Math.floor(Math.random() * pickFrom.length)];
  const nextUsed = new Set(usedIds);
  if (remaining.length) nextUsed.add(choice.id);
  else {
    nextUsed.clear();
    nextUsed.add(choice.id);
  }
  return { line: choice.text, nextUsed };
}
