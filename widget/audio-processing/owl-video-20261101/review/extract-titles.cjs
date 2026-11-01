const fs=require('fs'),path=require('path');
const {chromium}=require('C:/Users/alex/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const source='C:/Users/alex/Downloads/Совы. Голоса птиц России.mp4';
const out=__dirname;
(async()=>{
 const encoded=fs.readFileSync(source),browser=await chromium.launch({headless:true,executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',args:['--mute-audio']});
 try{
 const p=await browser.newPage({viewport:{width:600,height:450}});
 await p.route('https://owl-review.local/**',async r=>{
  const u=new URL(r.request().url());
  if(u.pathname==='/')return r.fulfill({contentType:'text/html',body:'<!doctype html><video id="video" muted preload="auto" src="/source.mp4"></video>'});
  if(u.pathname!='/source.mp4')return r.fulfill({status:404,body:''});
  const range=r.request().headers()['range'];
  if(range){const m=/bytes=(\d+)-(\d*)/.exec(range);const first=Number(m[1]),last=Math.min(encoded.length-1,m[2]?Number(m[2]):encoded.length-1);return r.fulfill({status:206,headers:{'Content-Type':'video/mp4','Accept-Ranges':'bytes','Content-Range':`bytes ${first}-${last}/${encoded.length}`,'Content-Length':String(last-first+1)},body:encoded.subarray(first,last+1)});}
  return r.fulfill({contentType:'video/mp4',body:encoded,headers:{'Accept-Ranges':'bytes'}});
 });
 await p.goto('https://owl-review.local/');
 const meta=await p.evaluate(async()=>{const v=document.getElementById('video');v.muted=true;v.pause();if(v.readyState<2)await new Promise((res,rej)=>{v.onloadeddata=res;v.onerror=()=>rej(Error('Video decode failed'));});return {duration:v.duration,width:v.videoWidth,height:v.videoHeight,muted:v.muted,paused:v.paused};});
 fs.writeFileSync(path.join(out,'video-metadata.json'),JSON.stringify(meta,null,2));
 const args=process.argv.slice(2),times=args.length?args.map(Number):Array.from({length:Math.ceil(meta.duration/2)},(_,i)=>i*2);
 for(const sec of times){
  const data=await p.evaluate(async sec=>{const v=document.getElementById('video');v.pause();if(Math.abs(v.currentTime-sec)>.005){await new Promise((res,rej)=>{v.onseeked=res;v.onerror=()=>rej(Error('Seek failed'));v.currentTime=sec;});}const c=document.createElement('canvas');c.width=v.videoWidth;c.height=38;c.getContext('2d').drawImage(v,0,v.videoHeight-38,v.videoWidth,38,0,0,v.videoWidth,38);return c.toDataURL('image/png');},Math.min(sec,meta.duration-.05));
  fs.writeFileSync(path.join(out,'title-'+sec.toFixed(2).padStart(8,'0')+'.png'),Buffer.from(data.split(',')[1],'base64'));
 }
 console.log(JSON.stringify({metadata:meta,frames:times.length,first:times[0],last:times.at(-1),output:out}));
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});