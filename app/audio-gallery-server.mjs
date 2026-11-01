// Read-only, allowlisted audio assets. User source video and analysis files are never served.
import fs from 'node:fs';import path from 'node:path';
const ROLES=['event','attention','alert','success','flight'];
const ID=/^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/;
export function createAudioGallery({appDir,soundDir}){
 let stamp='',cached={entries:[]},files=new Map();
 function catalog(){
  const sources=['bank-catalog.json','gallery-catalog.json'].map(n=>path.join(soundDir,n));
  const next=sources.map(f=>{try{return fs.statSync(f).mtimeMs}catch{return 0}}).join('|');
  if(next===stamp)return cached;
  const entries=[],allowed=new Map();
  for(const source of sources){let input;try{input=JSON.parse(fs.readFileSync(source,'utf8'))}catch{continue}
   for(const item of Array.isArray(input.entries)?input.entries:[]){
    if(typeof item.id!=='string'||item.id.length>80||!ID.test(item.id)||allowed.has(item.id)||!ROLES.includes(item.role)||!Number.isFinite(item.durationSeconds)||item.durationSeconds<.12||item.durationSeconds>10)continue;
    const relative=(item.id.startsWith('bird-')?'gallery/':'library/')+item.id+'.wav';if(item.file!==relative)continue;
    const full=path.resolve(soundDir,relative);if(!full.startsWith(path.resolve(soundDir)+path.sep))continue;
    try{if(!fs.lstatSync(full).isFile()||fs.lstatSync(full).isSymbolicLink()||fs.lstatSync(path.dirname(full)).isSymbolicLink()||!fs.realpathSync(full).startsWith(fs.realpathSync(soundDir)+path.sep))continue;}catch{continue}
    const safeText=(v,fallback)=>typeof v==='string'?v.slice(0,160):fallback;
    const name={ru:safeText(item.name?.ru,item.id),en:safeText(item.name?.en,item.id)};
    const species=item.species?{ru:safeText(item.species.ru,''),en:safeText(item.species.en,''),latin:safeText(item.species.latin,'')}:null;
    const tags=Array.isArray(item.tags)?item.tags.filter(t=>['natural','single-call','phrase','quiet','idle','flight'].includes(t)):[];
    entries.push({id:item.id,family:item.family,name,species,role:item.role,roles:Array.isArray(item.roles)?item.roles.filter(r=>ROLES.includes(r)):[item.role],tags,durationSeconds:item.durationSeconds,source:item.source?{startSeconds:item.source.startSeconds,endSeconds:item.source.endSeconds}:null,url:'/audio-gallery/'+item.id+'.wav'});allowed.set(item.id,full);
   }
  }
  stamp=next;files=allowed;cached={version:1,roles:ROLES,entries};return cached;
 }
 function respond(res,status,body,type){res.writeHead(status,{'content-type':type,'cache-control':'no-store','x-content-type-options':'nosniff'});res.end(body);}
 return {catalog,inject(html){if(html.includes('src="/audio-gallery-engine.js"'))return html;const head='<script src="/audio-gallery-catalog.js"></script><script src="/audio-gallery-engine.js"></script>';
   // Extend only the legacy inline sound-ID whitelist; do not rewrite mascot/layout source.
   html=html.replace("soundBankIds=new Set(['owl','system'].flatMap(family=>soundKinds.map(role=>family+'-'+role)))","soundBankIds=new Set([...['owl','system'].flatMap(family=>soundKinds.map(role=>family+'-'+role)),...(globalThis.VabesBirdCatalog?.entries||[]).map(item=>item.id)])");
   return html.replace('</head>',head+'</head>').replace('</body>','<script src="/audio-gallery.js"></script></body>');},
  handle(req,res){const url=new URL(req.url,'http://127.0.0.1');if(!['/api/audio-gallery','/audio-gallery-catalog.js','/audio-gallery-engine.js','/audio-gallery.js'].includes(url.pathname)&&!url.pathname.startsWith('/audio-gallery/'))return false;
   if(req.method!=='GET'){respond(res,405,'Method not allowed','text/plain');return true;}
   if(url.pathname==='/api/audio-gallery'){respond(res,200,JSON.stringify(catalog()),'application/json; charset=utf-8');return true;}
   if(url.pathname==='/audio-gallery-catalog.js'){respond(res,200,'globalThis.VabesBirdCatalog = '+JSON.stringify(catalog()).replaceAll('<','\\u003c')+';','text/javascript; charset=utf-8');return true;}
   if(url.pathname==='/audio-gallery-engine.js'||url.pathname==='/audio-gallery.js'){try{respond(res,200,fs.readFileSync(path.join(appDir,url.pathname.slice(1))),'text/javascript; charset=utf-8')}catch{respond(res,404,'Not found','text/plain')}return true;}
   const id=url.pathname.match(/^\/audio-gallery\/([a-z][a-z0-9-]{0,79})\.wav$/)?.[1];catalog();const file=id&&files.get(id);if(!file){respond(res,404,'Unknown clip','text/plain');return true;}respond(res,200,fs.readFileSync(file),'audio/wav');return true;
  }};
}
