/* Reference-only preferences: never replace a live character, voice or motion rig. */
(() => {
 'use strict';
 const data = globalThis.VabesSkinFamiliesData;
 if (!data?.families?.length || !data.heroes) return;
 const key = 'vabes.preview.skin-families.v1';
 const families = Object.freeze(data.families.map(family => Object.freeze({...family})));
 const familyIds = new Set(families.map(family => family.id));
 const sources = new Set(Object.values(data.heroes).flatMap(skins => Object.values(skins)));
 const listeners = new Set();
 const known = id => Object.hasOwn(data.heroes, id);
 const valid = (id, family) => known(id) && familyIds.has(family) && Object.hasOwn(data.heroes[id], family);
 function parse(raw) {
  try {
   const value = JSON.parse(raw || '{}');
   if (!value || typeof value !== 'object' || Array.isArray(value)) return {};
   return Object.fromEntries(Object.entries(value).filter(([id, family]) => valid(id, family)));
  } catch { return {}; }
 }
 let choices = {};
 try { choices = parse(localStorage.getItem(key)); } catch {}
 // Legacy per-hero maps resolve to one shared family without rewriting on read.
 const familyFor = id => known(id) ? choices['01-vabes'] || Object.values(choices)[0] || families[0].id : '';
 const source = (id, family = familyFor(id)) => valid(id, family) ? data.heroes[id][family] : '';
 const notify = () => { for (const listener of listeners) listener(); };
 function select(id, family) {
  if (!valid(id, family)) return false;
  return selectFamily(family);
 }
 function selectFamily(family) {
  if (!familyIds.has(family)) return false;
  choices = Object.fromEntries(Object.keys(data.heroes).map(id => [id, family]));
  try { localStorage.setItem(key, JSON.stringify(choices)); } catch {}
  notify();
  return true;
 }
 globalThis.addEventListener('storage', event => {
  if (event.key !== key && event.key !== null) return;
  choices = parse(event.newValue);
  notify();
 });
 globalThis.VabesPreviewSkins = Object.freeze({families, familyFor, source, select, selectFamily,
  ownsSource: value => sources.has(value), storageKey: key,
  subscribe(listener) { if (typeof listener !== 'function') return () => {}; listeners.add(listener); return () => listeners.delete(listener); }
 });
})();
