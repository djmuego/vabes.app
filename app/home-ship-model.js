/* Pure visual-seat schema; no job, provider or bridge authority. */
(()=>{'use strict';
const heroes=['01-vabes','02-bid','03-ada','04-ori','05-evi','06-sofa','07-pip','08-patch'];
const configs={
 '01-classic':{label:'Классический',floor:.342,cells:[]},
 '02-sealed':{label:'Платформа',floor:.342,cells:[]},
 '03-compact':{label:'Компактный',floor:.342,cells:[]},
 '04-honeycomb':{label:'Соты · 5 мест',floor:.37,cells:[[135,220],[340,220],[1196,220],[1400,220]]},
};
const legacyShipVariants={'05-flagship':'04-honeycomb','06-solar-seven':'04-honeycomb','07-solar-eight':'04-honeycomb','08-solar-circle':'04-honeycomb','09-solar-orbit':'04-honeycomb'};
function normalizeVariant(id){const raw=String(id||'');if(Object.hasOwn(configs,raw))return raw;return legacyShipVariants[raw]||'01-classic';}
function config(id){return configs[normalizeVariant(id)]||configs['01-classic'];}
function validate(raw){const seen=new Set(),used=new Set(),valid=id=>Object.hasOwn(configs,id),main=!raw?.main||raw.main==='original'?'original':normalizeVariant(raw.main);function take(hero){if(!heroes.some(id=>hero==='hero:'+id)||used.has(hero))return null;used.add(hero);return hero;}
 const mainSeats=Array.from({length:main==='original'?0:config(main).cells.length},(_,i)=>take(raw?.mainSeats?.[i]));
 const extras=(Array.isArray(raw?.extras)?raw.extras:[]).slice(0,16).filter(c=>c&&/^ship:[a-zA-Z0-9-]{1,64}$/.test(c.id)&&!seen.has(c.id)&&seen.add(c.id)).map(c=>{const variant=normalizeVariant(c.variant);return {id:c.id,variant,pilot:take(c.pilot),seats:Array.from({length:config(variant).cells.length},(_,i)=>take(c.seats?.[i]))};});return {main,mainSeats,extras};}
function occupants(fleet){return [...(fleet.mainSeats||[]).map((hero,slot)=>({hero,craft:'main',slot})),...fleet.extras.flatMap(c=>[{hero:c.pilot,craft:c.id,slot:'pilot'},...(c.seats||[]).map((hero,slot)=>({hero,craft:c.id,slot}))])].filter(s=>s.hero);}
function findSeat(fleet,hero){return occupants(fleet).find(s=>s.hero===hero)||null;}
function clearHero(fleet,hero){return {...fleet,mainSeats:(fleet.mainSeats||[]).map(h=>h===hero?null:h),extras:fleet.extras.map(c=>({...c,pilot:c.pilot===hero?null:c.pilot,seats:(c.seats||[]).map(h=>h===hero?null:h)}))};}
function slots(variant,main=false){return [...(main?[]:[{value:'pilot',label:'Центральное место'}]),...config(variant).cells.map((p,i)=>({value:String(i),label:'Сота '+(i+1)+(i===6?' · спереди':i<Math.floor(config(variant).cells.length/2)?' · слева':' · справа')}))];}
function mainBoarding(fleet){
 if(config(fleet.main).cells.length>0)return {variant:fleet.main,seats:fleet.mainSeats||[]};
 const variant='04-honeycomb';
 return {variant,seats:Array.from({length:config(variant).cells.length},()=>null)};
}
function boardingSlots(fleet,craftId,hero){
 if(!heroes.some(id=>hero==='hero:'+id))return [];
 const main=craftId==='main',craft=main?mainBoarding(fleet):fleet.extras.find(c=>c.id===craftId);if(!craft)return [];
 return slots(craft.variant,main).filter(slot=>{const occupant=main?craft.seats?.[Number(slot.value)]:slot.value==='pilot'?craft.pilot:craft.seats?.[Number(slot.value)];return !occupant||occupant===hero;});
}
function boardingSlot(fleet,craftId,hero,x=.5,y=.35){
 const main=craftId==='main',craft=main?mainBoarding(fleet):fleet.extras.find(c=>c.id===craftId);if(!craft)return null;
 const cfg=config(craft.variant),available=boardingSlots(fleet,craftId,hero);let best=null,distance=Infinity;
 for(const slot of available){const point=slot.value==='pilot'?[.5,cfg.floor]:cfg.cells[Number(slot.value)].map((v,i)=>v/(i?(cfg.artHeight||1024):(cfg.artWidth||1536))),d=Math.hypot(x-point[0],y-point[1]);if(d<distance){distance=d;best=slot.value;}}
 return best;
}
function upgradeMainForBoarding(fleet){
 if(config(fleet.main).cells.length>0)return fleet;
 const variant='04-honeycomb';
 return {...fleet,main:variant,mainSeats:Array.from({length:config(variant).cells.length},()=>null)};
}
globalThis.VabesShipModel=Object.freeze({boardingSlot,boardingSlots,upgradeMainForBoarding,configs,config,validate,occupants,findSeat,clearHero,slots});})();
