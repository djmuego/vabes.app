// Explicit owner-authorized batch. Uses the application's configured provider, never reads credentials.
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const {spawnSync} = require('node:child_process');
const root = path.resolve(__dirname, '..');
const {readVoiceCast,getHeroVoice,assertVoiceBinding} = require('./lib/hero-voice-lock.cjs');
const cast = readVoiceCast(root);
const direction = JSON.parse(fs.readFileSync(path.join(root,'brand/agents/voice-greetings-v01/voice-direction.json'),'utf8'));
const output = path.join(root,'.tmp/eleven-greetings-20261110');
const ffmpeg = path.join(root,'.tmp/owl-audio-tools/imageio_ffmpeg/binaries/ffmpeg-win-x86_64-v7.1.exe');
const base = 'http://127.0.0.1:7090';
const rate = 24000;
const sha = value => crypto.createHash('sha256').update(value).digest('hex');
const filterId = process.argv.find(arg=>arg.startsWith('--hero='))?.slice(7);
const profiles = direction.heroes.filter(hero=>!filterId||hero.id===filterId).map(hero=>{
 const voice=getHeroVoice(cast,hero.id);
 assertVoiceBinding(cast,{heroId:hero.id,voiceId:hero.voice,modelId:direction.model,provider:direction.provider});
 const profile=voice.profiles.greeting;
 if(hero.pitch!==profile.pitchSemitones||hero.tempo!==profile.tempo||hero.cue!==profile.cue||hero.reaction!==profile.reaction)throw Error('Greeting processing differs from locked profile: '+hero.id);
 return {...hero,voice:voice.voiceId,voiceName:voice.voiceName};
});
if(!profiles.length)throw Error('Unknown hero; no voice generation requested');
function convert(args,input) {
 const result=spawnSync(ffmpeg,['-nostdin','-hide_banner','-loglevel','error',...args],{input,maxBuffer:16*1024*1024,windowsHide:true});
 if(result.error||result.status!==0)throw Error('Audio processing failed: '+(result.error?.message||result.stderr.toString().slice(0,300)));
 return result.stdout;
}
function processAudio(raw,hero,target) {
 const ratio=2**(hero.pitch/12);
 const filters=`aresample=${rate},asetrate=${rate}*${ratio},aresample=${rate},atempo=${(hero.tempo/ratio).toFixed(6)},highpass=f=100,lowpass=f=9500`;
 const pcm=convert(['-i',raw,'-ac','1','-af',filters,'-f','f32le','-']);
 const frame=240,bins=[];
 for(let offset=0;offset+frame*4<=pcm.length;offset+=frame*4){let sum=0;for(let i=0;i<frame;i++){const x=pcm.readFloatLE(offset+i*4);sum+=x*x;}bins.push(Math.sqrt(sum/frame));}
 const threshold=Math.max(.0015,Math.max(...bins)*.035);
 const first=bins.findIndex(value=>value>threshold),last=bins.findLastIndex(value=>value>threshold);
 if(first<0||last-first<80||last-first>2200)throw Error('Unexpected speech duration: '+hero.id);
 const start=Math.max(0,(first-8)*frame),end=Math.min(pcm.length/4,(last+12)*frame);
 const voiced=bins.slice(first,last+1).filter(value=>value>=threshold);
 const rms=Math.sqrt(voiced.reduce((sum,value)=>sum+value*value,0)/voiced.length);
 let peak=0;for(let i=start;i<end;i++)peak=Math.max(peak,Math.abs(pcm.readFloatLE(i*4)));
 const gain=Math.min(.09/rms,.48/peak,5);
 const normalized=Buffer.alloc((end-start)*4);
 for(let i=0;i<end-start;i++){const edge=Math.min(1,i/(rate*.012),(end-start-1-i)/(rate*.025));normalized.writeFloatLE(pcm.readFloatLE((start+i)*4)*gain*edge,i*4);}
 fs.mkdirSync(path.dirname(target),{recursive:true});
 convert(['-y','-f','f32le','-ar',String(rate),'-ac','1','-i','-','-map_metadata','-1','-codec:a','libmp3lame','-b:a','96k',target],normalized);
 const decoded=convert(['-i',target,'-ar',String(rate),'-ac','1','-f','f32le','-']);
 let decodedPeak=0;for(let i=0;i<decoded.length;i+=4)decodedPeak=Math.max(decodedPeak,Math.abs(decoded.readFloatLE(i)));
 if(decodedPeak>.6)throw Error('Audio exceeds peak ceiling');
 return {durationSeconds:Math.round(decoded.length/4/rate*1000)/1000,peakDbfs:Math.round(20*Math.log10(decodedPeak)*10)/10,pcm:normalized};
}
async function main(){
 fs.mkdirSync(path.join(output,'raw'),{recursive:true});
 const page=await (await fetch(base+'/')).text();
 const token=page.match(/const TOKEN='([0-9a-f]{32})'/)?.[1];
 if(!token)throw Error('Local app session unavailable');
 const jobs=profiles.flatMap(hero=>['ru','en'].map(language=>({hero,language,text:hero[language],prompt:hero.cue+' '+hero[language]+' '+hero.reaction})));
 const clips=[],montage=[];
 for(const job of jobs){
  const {hero,language,text,prompt}=job;
  const cache=path.join(output,'raw',sha(JSON.stringify([direction.model,hero.voice,language,prompt]))+'.mp3');
  if(!fs.existsSync(cache)){
   const response=await fetch(base+'/api/owl',{method:'POST',headers:{'content-type':'application/json','x-loops-token':token},body:JSON.stringify({op:'tts',lang:language,model:direction.model,voice:hero.voice,speed:1,text:prompt}),signal:AbortSignal.timeout(50000)});
   if(!response.ok||!response.headers.get('content-type')?.includes('audio/')){const error=await response.json().catch(()=>({}));throw Error(hero.id+' '+response.status+' '+(error.error||'unexpected response')+' '+String(error.message||'').slice(0,400));}
   const bytes=Buffer.from(await response.arrayBuffer());if(bytes.length<1000)throw Error('Incomplete recording');fs.writeFileSync(cache,bytes);
  }
  const target=path.join(output,language,hero.id+'.mp3');
  const measured=processAudio(cache,hero,target);
  const bytes=fs.readFileSync(target);
  clips.push({heroId:hero.id,language,text,prompt,provider:'elevenlabs',model:direction.model,voiceId:hero.voice,voiceName:hero.voiceName,characterRu:hero.characterRu,pitchSemitones:hero.pitch,tempo:hero.tempo,audio:language+'/'+hero.id+'.mp3',source:'raw/'+path.basename(cache),sourceSha256:sha(fs.readFileSync(cache)),sha256:sha(bytes),bytes:bytes.length,durationSeconds:measured.durationSeconds,peakDbfs:measured.peakDbfs});
  if(language==='ru')montage.push(measured.pcm,Buffer.alloc(rate*4*.4));
  console.log(hero.id+' '+language+' '+measured.durationSeconds+'s peak '+measured.peakDbfs+' dBFS');
 }
 const manifest={schemaVersion:2,purpose:'Original comic character introductions; ElevenLabs recordings with individual gentle cartoon processing',provider:'elevenlabs',generatedUtc:new Date().toISOString(),audioAuditioned:false,sourceRegistry:'brand/agents/team-registry-v01.json',clips};
 fs.writeFileSync(path.join(output,filterId?'manifest-'+filterId+'.json':'manifest.json'),JSON.stringify(manifest,null,2)+'\n');
 if(montage.length)convert(['-y','-f','f32le','-ar',String(rate),'-ac','1','-i','-','-codec:a','libmp3lame','-b:a','96k',path.join(output,filterId?'sample-'+filterId+'.mp3':'audition-ru.mp3')],Buffer.concat(montage));
 console.log('Prepared '+clips.length+' recordings. No production files installed.');
}
main().catch(error=>{console.error(error.message);process.exitCode=1});
