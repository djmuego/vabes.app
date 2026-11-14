/* Explicit browser-origin companion preferences; no provider or process authority. */
(() => {
  'use strict';
  if(globalThis.VabesMascotPreferences)return;
  const STORAGE='vabes.mascot.main.v1',THEME_STORAGE='vabes.owl.visualTheme';
  const compatibility=Object.freeze({'01-vabes':'natural','02-bid':'hologram','03-ada':'robot','04-ori':'hologram','05-evi':'hologram-classic','06-sofa':'hologram','07-pip':'hologram','08-patch':'hologram','09-adam':'robot'});
  const themes=new Set(['natural','robot','hologram','hologram-classic']),doc=globalThis.document;
  const preview=doc?.documentElement?.dataset?.mascotPreview==='true';
  const scope=Object.freeze({kind:'browser-origin',origin:globalThis.location?.origin||'unknown'});
  let current=null,readError=null,baseArt=null;
  const copy=profile=>profile?{...profile}:null;
  function valid(profile){return !!profile&&profile.version===1&&Object.hasOwn(compatibility,profile.heroId)&&profile.skin==='2d'&&profile.compatibilityTheme===compatibility[profile.heroId];}
  function readStored(){
    try{const raw=globalThis.localStorage.getItem(STORAGE),legacy=globalThis.localStorage.getItem(THEME_STORAGE);let profile=null;try{profile=raw?JSON.parse(raw):null;}catch{}
      readError=null;
      // Retire only the experimental live skin; keep identity and other preferences intact.
      if(profile?.version===1&&profile.skin==='cyber'&&Object.hasOwn(compatibility,profile.heroId)&&profile.compatibilityTheme===compatibility[profile.heroId]&&legacy===profile.compatibilityTheme){
        profile={...profile,skin:'2d'};
        try{globalThis.localStorage.setItem(STORAGE,JSON.stringify(profile));}catch{readError='storage-unavailable';}
      }
      current=valid(profile)&&profile.compatibilityTheme===legacy?{version:1,heroId:profile.heroId,skin:'2d',compatibilityTheme:profile.compatibilityTheme,updatedAt:profile.updatedAt||null}:null;
      return themes.has(legacy)?legacy:'natural';
    }catch{current=null;readError='storage-unavailable';return 'natural';}
  }
  const hero=id=>globalThis.VabesTeamArt?.characters?.find(character=>character.id===id)||null;
  function installBridge(){
    if(preview||baseArt||!globalThis.VabesThemeArt)return;
    baseArt=globalThis.VabesThemeArt;
    const selected=theme=>current&&current.compatibilityTheme===theme?hero(current.heroId):null;
    globalThis.VabesThemeArt=Object.freeze({...baseArt,
      svg(theme,namespace){const character=selected(theme);return character&&theme!=='natural'?globalThis.VabesTeamArt?.svg(character.id,namespace)||baseArt.svg(theme,namespace):baseArt.svg(theme,namespace);},
      capabilities(theme){const character=selected(theme);return character?.rig||baseArt.capabilities(theme);}
    });
  }
  function read(){return {profile:copy(current),persisted:!readError,error:readError,scope};}
  function notify(result){if(doc?.dispatchEvent&&typeof globalThis.CustomEvent==='function')doc.dispatchEvent(new CustomEvent('vabes-mascot-main',{detail:result}));}
  function apply({notifyChange=true}={}){
    const theme=readStored();installBridge();let applied=false;
    if(!preview){const result=globalThis.VabesMascotThemes?.refreshMain?.(theme);applied=!!result&&result.theme===theme;}
    const result={...read(),applied,theme,preview};if(notifyChange)notify(result);return result;
  }
  function transact(profile,theme){
    let storage,previousProfile,previousTheme,wrote=false;
    try{
      storage=globalThis.localStorage;
      previousProfile=storage.getItem(STORAGE);previousTheme=storage.getItem(THEME_STORAGE);
      storage.setItem(THEME_STORAGE,theme);wrote=true;
      const encoded=profile?JSON.stringify(profile):null;
      if(encoded===null)storage.removeItem(STORAGE);else storage.setItem(STORAGE,encoded);
      if(storage.getItem(STORAGE)!==encoded||storage.getItem(THEME_STORAGE)!==theme)throw new Error('Preference verification failed');
    }catch{
      let rollbackComplete=true;
      if(wrote)for(const [key,value]of [[THEME_STORAGE,previousTheme],[STORAGE,previousProfile]])try{if(value===null)storage.removeItem(key);else storage.setItem(key,value);}catch{rollbackComplete=false;}
      readStored();const result={ok:false,persisted:false,applied:false,error:'storage-unavailable',rollbackComplete,profile:copy(current),scope};notify(result);return result;
    }
    const result={ok:true,...apply({notifyChange:false}),persisted:true};notify(result);return result;
  }
  function save(heroId,options={}){
    if(typeof heroId!=='string'||!Object.hasOwn(compatibility,heroId)||options.skin!=='2d')return {ok:false,persisted:false,applied:false,error:'unsupported-companion',scope};
    if(!hero(heroId)||!globalThis.VabesTeamArt?.svg?.(heroId,'preference-check'))return {ok:false,persisted:false,applied:false,error:'art-unavailable',scope};
    return transact({version:1,heroId,skin:'2d',compatibilityTheme:compatibility[heroId],updatedAt:new Date().toISOString()},compatibility[heroId]);
  }
  function clear(){return transact(null,'natural');}
  function reconcileTheme(theme){
    if(!themes.has(theme))return {ok:false,persisted:false,error:'unsupported-theme',scope};
    if(preview)return {ok:true,...read(),applied:false,preview:true};
    if(!current||current.compatibilityTheme===theme)return {ok:true,...read(),applied:false};
    return transact(null,theme);
  }
  readStored();installBridge();
  globalThis.VabesMascotPreferences=Object.freeze({read,save,clear,apply,reconcileTheme,storageKey:STORAGE,themeStorageKey:THEME_STORAGE,compatibility,scope});
  globalThis.addEventListener?.('storage',event=>{if(event.key===STORAGE||event.key===THEME_STORAGE||event.key===null)apply();});
})();
