import test from 'node:test';
import assert from 'node:assert/strict';
import { GeminiLiveTransport } from './transport.mjs';
import { PlaybackQueue } from './audio/playback.mjs';

test('reused transport connects with injected fake provider, streams PCM, interrupts and closes without network',async()=>{
 let params;const sent=[],audio=[],interrupts=[];let closed=false;
 const session={sendRealtimeInput:x=>sent.push(x),sendClientContent(){},sendToolResponse(){},close(){closed=true;}};
 const t=new GeminiLiveTransport({model:'offline-test-model',connect:async p=>{params=p;return session;},startTimeoutMs:1000});
 const on={transcript(){},audioOut:p=>audio.push(p),interrupted:()=>interrupts.push(1),toolCall:async c=>({id:c.id,ok:false,error:'disabled'}),state(){},usage(){},error:e=>{throw Error(e.message);}};
 const start=t.start({lang:'ru',autoDetectLang:true,persona:'Vabes test',tools:[]},on);await Promise.resolve();params.callbacks.onmessage({setupComplete:{}});await start;
 assert.equal(params.config.systemInstruction,'Vabes test');assert.deepEqual(params.config.responseModalities,['AUDIO']);
 t.pushAudio(new Int16Array([1,2,3]));assert(sent.some(x=>x.audio));
 const event={serverContent:{modelTurn:{parts:[{inlineData:{mimeType:'audio/pcm;rate=24000',data:Buffer.from([1,0,2,0]).toString('base64')}}]}}};
 params.callbacks.onmessage(event);assert.equal(audio.length,1);assert.deepEqual([...audio[0]],[1,2]);
 t.interrupt();assert.equal(interrupts.length,1);params.callbacks.onmessage(event);assert.equal(audio.length,1,'interrupted audio must be dropped');
 t.standby();assert(sent.some(x=>x.audioStreamEnd));t.resume();await t.close();assert.equal(closed,true);
});

test('reused playback queues sequential chunks and flushes all scheduled output',()=>{
 const starts=[],cancelled=[];const queue=new PlaybackQueue({now:()=>0,schedule:(pcm,at)=>{starts.push(at);return{durationSec:1,stop:()=>cancelled.push(at)}}});
 queue.enqueue(new Int16Array([1]));queue.enqueue(new Int16Array([2]));assert(starts[1]>=starts[0]+1);queue.flush();assert.equal(cancelled.length,2);assert.equal(queue.isPlaying,false);assert.equal(queue.outputLevel,0);
});
