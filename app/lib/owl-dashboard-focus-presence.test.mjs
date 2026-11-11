import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import vm from 'node:vm';
import {fileURLToPath} from 'node:url';

const app=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const noop=()=>{};

function dashboard(file){
  const source=fs.readFileSync(path.join(app,file),'utf8');
  const start=source.indexOf('  async function heartbeat(){');
  const end=source.indexOf('  async function setSoundOptions',start);
  assert.ok(start>=0&&end>start,`${file}: heartbeat exists`);
  const focusEvents=source.match(/  addEventListener\('focus',\(\)=>void heartbeat\(\)\);addEventListener\('blur',\(\)=>void heartbeat\(\)\);/);
  assert.ok(focusEvents,`${file}: focus changes refresh presence`);
  let focused=true,requestImpl;
  const events=new Map();
  const document={visibilityState:'visible',hasFocus:()=>focused};
  const context=vm.createContext({
    clientId:'test-window',document,queueMicrotask,
    addEventListener:(name,handler)=>events.set(name,handler),
    request:(...args)=>requestImpl(...args),
    audio:{setEnabled:noop,setVolume:noop},storage:{set:noop},panel:{hidden:true},
    syncFlightSound:noop,syncNativeFlight:noop,syncAttentionWaiting:noop,
    receiveBehavior:noop,broadcastBehavior:noop,receiveMotion:noop,broadcastMotion:noop,
    receiveOpacity:noop,broadcastOpacity:noop,receiveAttention:noop,broadcastAttention:noop,
    applyNativeMood:noop,receiveSoundOptions:noop,broadcast:noop,labels:noop,
  });
  const state='var heartbeatBusy=false,heartbeatPending=false,bridgeState=null,bridgeAt=0,pendingBehavior=false,pendingMotion=false,pendingOpacity=false,opacityDraft=null,pendingAttention=false,pendingSettings=false,volumeDraft=null,enabled=false,volume=0;';
  vm.runInContext(state+source.slice(start,end)+focusEvents[0]+'globalThis.heartbeat=heartbeat;',context,{filename:file});
  return {context,document,events,setFocused:value=>{focused=value;},setRequest:impl=>{requestImpl=impl;}};
}

for(const file of ['owl-dashboard.js','index.html']){
  test(`${file}: only the focused visible window owns presence`,async()=>{
    const page=dashboard(file),visible=[];
    page.setRequest(async(path,options)=>{
      if(path==='/status')return {app:'VabesOwl',sound:false,volume:0};
      assert.equal(path,'/presence');
      visible.push(JSON.parse(options.body).visible);
      return {app:'VabesOwl'};
    });
    await page.context.heartbeat();
    page.setFocused(false);
    page.events.get('blur')();
    await new Promise(resolve=>setImmediate(resolve));
    page.setFocused(true);
    page.document.visibilityState='hidden';
    await page.context.heartbeat();
    assert.deepEqual(visible,[true,false,false]);
  });

  test(`${file}: blur during an in-flight presence request is not lost`,async()=>{
    const page=dashboard(file),visible=[];
    let completeFirst,firstPresence=true;
    page.setRequest(async(path,options)=>{
      if(path==='/status')return {app:'VabesOwl',sound:false,volume:0};
      assert.equal(path,'/presence');
      visible.push(JSON.parse(options.body).visible);
      if(firstPresence){firstPresence=false;return new Promise(resolve=>{completeFirst=()=>resolve({app:'VabesOwl'});});}
      return {app:'VabesOwl'};
    });
    const first=page.context.heartbeat();
    await new Promise(resolve=>setImmediate(resolve));
    assert.deepEqual(visible,[true]);
    page.setFocused(false);
    page.events.get('blur')();
    completeFirst();
    await first;
    await new Promise(resolve=>setImmediate(resolve));
    assert.deepEqual(visible,[true,false]);
  });
}
