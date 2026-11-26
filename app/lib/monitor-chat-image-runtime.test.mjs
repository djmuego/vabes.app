import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const APP_DIR = fileURLToPath(new URL('..', import.meta.url));
import { randomUUID } from 'node:crypto';
import { Readable } from 'node:stream';
import { createMonitorChatImageRuntime } from './monitor-chat-image-runtime.mjs';
import { createChatImageConnectionReader } from './chat-image-connection.mjs';
import { startNewChat } from './chats-history-store.mjs';
import { wireCaptureIndex, wireCaptureMonitor } from '../../tools/prepare-chat-capture-integration.mjs';
import vm from 'node:vm';

async function fixture(t){
 const root=await fs.mkdtemp(path.join(os.tmpdir(),'vabes-image-wire-'));
 t.after(()=>fs.rm(root,{recursive:true,force:true}));
 const chatDir=path.join(root,'.dispatch','chats');await fs.mkdir(chatDir,{recursive:true});
 const identity={project:'demo',thread:'project-architect',chatId:randomUUID(),channel:'codex'};
 const state={v:1,project:'demo',thread:identity.thread,activeMeta:{chatId:identity.chatId},messages:[{id:'text',role:'user',text:'Keep me',at:1}],history:[]};
 const mirror=path.join(chatDir,'planning-'+identity.thread+'.json');await fs.writeFile(mirror,JSON.stringify(state));
 const options={token:'fixture',projects:()=>({demo:{folder:root}}),settings:()=>({licenseActive:true,reasoning:{enabled:{codex:true,cursor:true}}}),appDir:APP_DIR,
 connectionReader:async channel=>({channel,model:'fixture-model',provider:'openai',billing:'subscription-cli',authMode:'chatgpt',inputModalities:channel==='codex'?['image']:[],imageFlag:true,ephemeralFlag:true,executable:path.join(root,'fixture.exe'),probeResult:{ok:true}}),
 gate:()=>({allowed:true,route:'subscription-cli'}),executor:async()=>{throw new Error('Provider must not run during selection');}};
 return {root,identity,state,mirror,options,runtime:createMonitorChatImageRuntime(options)};
}
test('server binds existing named chat and validates capability; client model/auth/path are ignored',async t=>{
 const f=await fixture(t),out=await f.runtime.select({...f.identity,model:'injected',authMode:'api',executable:'outside'});
 assert.equal(out.destination.architect,f.identity.thread);assert.equal(out.destination.model,'fixture-model');assert.equal(out.capability.supported,true);
 assert.equal(out.destination.revision.length,64);
 await assert.rejects(f.runtime.select({...f.identity,chatId:randomUUID()}));
 await assert.rejects(f.runtime.select({...f.identity,project:'outside'}));
 assert.deepEqual(JSON.parse(await fs.readFile(f.mirror)),f.state);
});
test('route persists across server instances; changed route invalidates old pinned destination without fallback',async t=>{
 const f=await fixture(t),first=await f.runtime.select(f.identity);
 const restarted=createMonitorChatImageRuntime(f.options);assert.equal((await restarted.service.capability(first.destination)).supported,true);
 const changed=await restarted.select({...f.identity,channel:'cursor'});assert.equal(changed.destination.channel,'cursor');assert.equal(changed.capability.supported,false);
 await assert.rejects(restarted.service.capability(first.destination),/destination-changed/);
});
test('chat switch rejects new sends but retains exact archived chat read authorization',async t=>{
 const f=await fixture(t),out=await f.runtime.select(f.identity);
 f.state.history=[{chatId:f.identity.chatId,messages:f.state.messages}];f.state.activeMeta.chatId=randomUUID();f.state.messages=[];await fs.writeFile(f.mirror,JSON.stringify(f.state));
 assert.deepEqual(await f.runtime.service.list(out.destination),[]);
 await assert.rejects(f.runtime.service.capability(out.destination),/destination-changed/);
 await assert.rejects(f.runtime.select(f.identity));
});
async function invoke(runtime,url,body,headers={}){
 const req=Readable.from(body===undefined?[]:[Buffer.from(JSON.stringify(body))]);req.url=url;req.method=body===undefined?'GET':'POST';req.headers={host:'127.0.0.1:7090',origin:'http://127.0.0.1:7090','x-loops-token':'fixture','content-type':'application/json',...headers};
 let status,content,responseHeaders;const res={writeHead(code,head){status=code;responseHeaders=head;},end(value){content=value;}};
 const handled=await runtime.handle(req,res);return {handled,status,headers:responseHeaders,body:content};
}
test('runtime exact routes require token and same Origin; static files are fixed allowlist',async t=>{
 const f=await fixture(t);
 assert.equal((await invoke(f.runtime,'/api/chat-image/selection',f.identity)).status,200);
 for(const headers of [{'x-loops-token':'bad'},{origin:'http://127.0.0.1:9999'},{host:'attacker:7090'}])assert.equal((await invoke(f.runtime,'/api/chat-image/selection',f.identity,headers)).status,403);
 const asset=await invoke(f.runtime,'/chat-workspace/capture-core.js');assert.equal(asset.status,200);assert.match(String(asset.body),/captureFrame/);
 assert.equal((await invoke(f.runtime,'/chat-workspace/../secrets')).handled,false);
});
test('capability reader uses actual catalogue and read-only CLI help/status; unknown and stale metadata fail closed',async t=>{
 const f=await fixture(t);await fs.writeFile(path.join(f.root,'config.toml'),'model = "fixture-model"\n');
 const catalogue={fetched_at:new Date().toISOString(),models:[{slug:'fixture-model',input_modalities:['text','image']}]};await fs.writeFile(path.join(f.root,'models_cache.json'),JSON.stringify(catalogue));
 let calls=[];const deps={home:f.root,probe:()=>({ok:true,executable:'fixture'}),resolveCommand:async()=>({command:'fixture',prefix:[]}),run:async(_cmd,args)=>{calls.push(args);return args[0]==='exec'?{stdout:'--image <FILE>\n--ephemeral\n'}:{stderr:'Logged in using ChatGPT'};}};
 const read=createChatImageConnectionReader(deps),value=await read('codex');assert.equal(value.authMode,'chatgpt');assert.equal(value.imageFlag,true);assert.deepEqual(value.inputModalities,['text','image']);await read('codex');assert.equal(calls.length,2);
 const old=createChatImageConnectionReader({...deps,now:()=>Date.now()+8*86400000});assert.equal((await old('codex')).imageFlag,false);
 assert.deepEqual((await read('cursor')).inputModalities,[]);
});
test('blank-comment image is archived when starting a new named chat',()=>{
 const data=new Map([['active',JSON.stringify([{id:'image',role:'user',kind:'image',text:'',attachment:{id:randomUUID()}}])]]);
 const storage={getItem:key=>data.get(key)||null,setItem:(key,value)=>data.set(key,value),removeItem:key=>data.delete(key)};
 const result=startNewChat({storage,scope:'fixture',activeKey:'active',name:'Next',now:()=>1000});assert.equal(result.ok,true);assert.ok(result.savedId);assert.equal(JSON.parse(data.get('vabes.chats.history.v1.fixture'))[0].messages[0].kind,'image');
});
test('shared integration candidate is idempotent, parses and preserves existing message/footer source',async()=>{
 const source=await fs.readFile(path.join(APP_DIR,'index.html'),'utf8'),candidate=wireCaptureIndex(source);
 const composer=await fs.readFile(path.join(APP_DIR,'chat-capture-ui.js'),'utf8');assert.doesNotMatch(composer,/\[data-send\]|dataset\.send\s*=/);assert.match(composer,/dataset\.captureSend/);
 assert.equal(wireCaptureIndex(candidate),candidate);assert.match(candidate,/m\.kind==='image'/);assert.match(candidate,/capture-workspace\.js/);
 for(const match of candidate.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/g)){const body=match[2].trim();if(!body||/\btype\s*=\s*["']module["']/i.test(match[1])||/^\s*import\s/m.test(body))continue;new vm.Script(body);}
 const monitor=await fs.readFile(path.join(APP_DIR,'monitor.mjs'),'utf8'),wired=wireCaptureMonitor(monitor);assert.equal(wireCaptureMonitor(wired),wired);assert.match(wired,/CHAT_IMAGE_PATHS.has\(pathname\)/);
});
