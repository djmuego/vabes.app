/* Pure visual-seat schema; no job, provider or bridge authority. */
(()=>{'use strict';
const heroes=['01-vabes','02-bid','03-ada','04-ori','05-evi','06-sofa','07-pip','08-patch'];
const configs={
 '01-classic':{label:'Классический',floor:.342,cells:[]},
 '02-sealed':{label:'Платформа',floor:.342,cells:[]},
 '03-compact':{label:'Компактный',floor:.342,cells:[]},
 '04-honeycomb':{label:'Соты · 5 мест',floor:.37,cells:[[135,220],[340,220],[1196,220],[1400,220]]},
 '05-flagship':{label:'Флагман · 8 мест',floor:.36,cells:[[128,200],[310,210],[510,230],[1026,230],[1226,210],[1400,200],[768,510]]},
 '06-solar-seven':{label:'Солнечный подиум · 7',description:'Архитектор и три симметричные пары. Две платформы, четыре опоры и солнечный дисплей.',solar:true,artWidth:1254,artHeight:1254,floor:.225,cells:[[90,155],[245,160],[410,172],[844,172],[1009,160],[1164,155]],cellScales:[.06,.08,.10,.10,.08,.06]},
 '07-solar-eight':{label:'Солнечный подиум · 8',description:'Архитектор, три пары и маленький герой спереди. Солнце с читаемым каналом сообщений.',solar:true,artWidth:1254,artHeight:1254,floor:.19,cells:[[90,108],[245,118],[410,128],[844,128],[1009,118],[1164,108],[627,348]],cellScales:[.06,.08,.10,.10,.08,.06,.055]},
 '08-solar-circle':{label:'Солнце слева · 7',description:'Главный по центру; три пары ниже и меньше, последняя на полу. Солнце и дисплей слева.',solar:true,artWidth:1536,artHeight:1024,floorX:1018/1536,floor:285/1024,displayX:340/1536,displayY:535/1024,displayWidth:.185,sunWidth:.34,cells:[[810,464],[820,640],[765,795],[1265,795],[1216,640],[1225,464]],cellScales:[.105,.08,.06,.06,.08,.105]},
 '09-solar-orbit':{label:'Вокруг солнца · 7',description:'Главный сверху; три пары сидят в гнёздах по окружности солнца — сбоку и снизу. Крупные, средние и маленькие.',solar:true,artWidth:1254,artHeight:1254,floor:240/1254,displayY:.51,displayWidth:.30,sunWidth:.58,cells:[[210,395],[165,745],[410,956],[844,956],[1089,745],[1044,395]],cellScales:[.13,.10,.075,.075,.10,.13],seatFronts:[[85,418,250,100],[50,763,230,94],[315,971,190,72],[749,971,190,72],[974,763,230,94],[919,418,250,100]]}
};
function config(id){return configs[id]||configs['01-classic'];}
function validate(raw){const seen=new Set(),used=new Set(),valid=id=>Object.hasOwn(configs,id),main=valid(raw?.main)?raw.main:'original';function take(hero){if(!heroes.some(id=>hero==='hero:'+id)||used.has(hero))return null;used.add(hero);return hero;}
 const mainSeats=Array.from({length:main==='original'?0:config(main).cells.length},(_,i)=>take(raw?.mainSeats?.[i]));
 const extras=(Array.isArray(raw?.extras)?raw.extras:[]).slice(0,16).filter(c=>c&&/^ship:[a-zA-Z0-9-]{1,64}$/.test(c.id)&&!seen.has(c.id)&&seen.add(c.id)).map(c=>{const variant=valid(c.variant)?c.variant:'01-classic';return {id:c.id,variant,pilot:take(c.pilot),seats:Array.from({length:config(variant).cells.length},(_,i)=>take(c.seats?.[i]))};});return {main,mainSeats,extras};}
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
