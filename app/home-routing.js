/* Routes real project and provider lanes through existing primary agents. */
(()=>{'use strict';
const KEY='vabes.home.routing.v1',ORDER=['04-ori','03-ada','05-evi','02-bid'],NAMES={'04-ori':'Планирование','03-ada':'Разработка','05-evi':'Проверка','02-bid':'Инженерия и готовность'},VALID=new Set(ORDER),MAX_SOURCE=200;
const storage=()=>{try{return globalThis.localStorage||globalThis.window?.localStorage||null;}catch{return null;}};
function sourceKey(sourceId){return typeof sourceId==='string'&&sourceId.length>0&&sourceId.length<=MAX_SOURCE&&!/[\x00-\x1f]/.test(sourceId)?sourceId:null;}
function overrides(){try{const raw=JSON.parse(storage()?.getItem(KEY)||'{}');if(!raw||typeof raw!=='object'||Array.isArray(raw))return {};const out=Object.create(null);for(const [key,value] of Object.entries(raw).slice(0,128)){if(sourceKey(key)&&Array.isArray(value))out[key]=clean(value);}return out;}catch{return Object.create(null);}}
function clean(ids){if(!Array.isArray(ids))return [];const seen=new Set(),result=[];for(const id of ids){if(typeof id==='string'&&VALID.has(id)&&!seen.has(id)){seen.add(id);result.push(id);if(result.length===4)break;}}return result;}
function roleTargets(role){if(typeof role!=='string')return [];const s=role.normalize('NFKC').toLocaleLowerCase('ru-RU'),found=new Set();
 if(/architect|planner|planning|orchestrat|архитект|план|оркестр/.test(s))found.add('04-ori');
 if(/coder|developer|engineer|coding|development|design|разработ|инженер|код|дизайн/.test(s))found.add('03-ada');
 if(/reviewer|review|security|qa|ревью|тест|провер|безопас/.test(s))found.add('05-evi');
 if(/devops|deploy|release|operations|infra|системн|выпуск|разверт|эксплуатац/.test(s))found.add('02-bid');
 return ORDER.filter(id=>found.has(id));
}
function infer(lanes){const found=new Set();for(const lane of Array.isArray(lanes)?lanes:[])for(const id of roleTargets(lane?.role))found.add(id);return ORDER.filter(id=>found.has(id));}
function laneSource(sourceId,data){const source=sourceKey(sourceId),lanes=Array.isArray(data?.lanes)?data.lanes:[];if(!source)return [];
 if(source.startsWith('project:')){const key=source.slice(8);return key?lanes.filter(l=>String(l?.key??l?.projectKey??'')===key):[];}
 if(source.startsWith('provider:')){const [vendor,...rest]=source.slice(9).split('|'),model=rest.join('|'),v=vendor.toLocaleLowerCase('en-US');if(!v)return [];return lanes.filter(l=>{const lv=String(l?.vendor??l?.provider??'').toLocaleLowerCase('en-US');if(lv!==v)return false;if(!model)return true;const lm=l?.model??l?.modelId??l?.modelName;if(lm==null||lm==='')return true;return String(lm).toLocaleLowerCase('en-US')===model.toLocaleLowerCase('en-US');});}
 return [];
}
function read(sourceId,data){const key=sourceKey(sourceId);if(!key)return null;const saved=overrides();return Object.hasOwn(saved,key)?[...saved[key]]:null;}
function set(sourceId,heroIds){const key=sourceKey(sourceId);if(!key)return {ok:false,persisted:false};const saved=overrides();if(heroIds===null)delete saved[key];else saved[key]=clean(heroIds);let persisted=false;try{const store=storage();if(store){store.setItem(KEY,JSON.stringify(saved));persisted=true;}}catch{}try{globalThis.document?.dispatchEvent(new CustomEvent('vabes-home-routing',{detail:{sourceId:key,heroIds:heroIds===null?null:(saved[key]||[]),persisted}}));}catch{}return {ok:true,persisted};}
function resolve(sourceId,data){const key=sourceKey(sourceId),lanes=laneSource(key,data);if(!key)return {heroIds:[],mode:'direct',lanes:[],summaryRu:'Напрямую к главному агенту'};const saved=read(key,data),manual=saved!==null,heroIds=manual?saved:infer(lanes);const laneNumbers=[...new Set(lanes.map(l=>l?.n).filter(Number.isFinite))].slice(0,64);const mode=manual?'manual':heroIds.length?'role':'direct';const summaryRu=heroIds.length?heroIds.map(id=>NAMES[id]).join(' → ')+(manual?' · вручную':''):'Напрямую к главному агенту';return {heroIds,mode,lanes:laneNumbers,summaryRu};}
globalThis.VabesHomeRouting=Object.freeze({infer,read,set,resolve,storageKey:KEY});
})();
