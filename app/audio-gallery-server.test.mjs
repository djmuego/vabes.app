import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {createAudioGallery} from './audio-gallery-server.mjs';
const appDir=path.dirname(fileURLToPath(import.meta.url)),project=path.dirname(appDir),soundDir=path.join(project,'widget','sounds');
function response(){return {status:null,headers:null,body:null,writeHead(status,headers){this.status=status;this.headers=headers;},end(body){this.body=body;}};}
test('actual gallery exposes all processed voices and preserves the ten core sounds',()=>{
 const service=createAudioGallery({appDir,soundDir}),bird=JSON.parse(fs.readFileSync(path.join(soundDir,'gallery-catalog.json'),'utf8'));
 const entries=service.catalog().entries;
 assert.equal(entries.length,bird.entries.length+10);assert.equal(new Set(entries.map(e=>e.id)).size,entries.length);
 assert.equal(new Set(entries.filter(e=>e.species).map(e=>e.species.ru)).size,18);
 assert.ok(entries.every(e=>e.url==='/audio-gallery/'+e.id+'.wav'&&!e.file));
 assert.ok(entries.some(e=>e.roles.length<5));assert.ok(entries.some(e=>e.tags.includes('idle')));
});
test('only explicit member WAVs are served, and source recordings stay private',()=>{
 const service=createAudioGallery({appDir,soundDir}),entry=service.catalog().entries.find(e=>e.id.startsWith('bird-'));
 const result=response();assert.equal(service.handle({method:'GET',url:entry.url},result),true);
 assert.equal(result.status,200);assert.equal(result.headers['content-type'],'audio/wav');assert.equal(result.headers['x-content-type-options'],'nosniff');assert.equal(result.body.subarray(0,4).toString(),'RIFF');
 const unknown=response();service.handle({method:'GET',url:'/audio-gallery/bird-unlisted-99.wav'},unknown);assert.equal(unknown.status,404);
 assert.equal(service.handle({method:'GET',url:'/widget/audio-processing/originals/mono.wav'},response()),false);
 assert.equal(service.handle({method:'GET',url:'/api/status'},response()),false);
});
test('read-only endpoints reject mutations and malformed IDs',()=>{
 const service=createAudioGallery({appDir,soundDir});
 for(const url of ['/api/audio-gallery','/audio-gallery.js','/audio-gallery-engine.js','/audio-gallery/bird-eagle-01.wav']){const res=response();assert.equal(service.handle({method:'POST',url},res),true);assert.equal(res.status,405);}
 for(const url of ['/audio-gallery/%2e%2e.wav','/audio-gallery/bird-eagle-01.wav/extra','/audio-gallery/file.js']){const res=response();service.handle({method:'GET',url},res);assert.equal(res.status,404);}
});
test('metadata is JSON, script catalog escapes markup and never includes private input paths',()=>{
 const service=createAudioGallery({appDir,soundDir}),res=response();service.handle({method:'GET',url:'/api/audio-gallery'},res);
 assert.equal(res.status,200);assert.equal(JSON.parse(res.body).entries.length,service.catalog().entries.length);assert.doesNotMatch(res.body,/Downloads|originals|sourceSha256/);
 const script=response();service.handle({method:'GET',url:'/audio-gallery-catalog.js'},script);assert.ok(script.body.startsWith('globalThis.VabesBirdCatalog = '));assert.doesNotMatch(script.body,/<\/script>/i);
});
test('additive injection preserves the existing page and is idempotent',()=>{
 const service=createAudioGallery({appDir,soundDir});
 const marker="soundBankIds=new Set(['owl','system'].flatMap(family=>soundKinds.map(role=>family+'-'+role)))";
 const input='<html><head><title>Preserve me</title></head><body><main data-owner="Claude">Original layout</main><script>'+marker+';</script></body></html>';
 const output=service.inject(input);
 assert.ok(output.includes('<main data-owner="Claude">Original layout</main>'));assert.ok(output.includes('globalThis.VabesBirdCatalog?.entries'));
 assert.ok(output.indexOf('/audio-gallery-catalog.js')<output.indexOf(marker.slice(0,12)));
 assert.ok(output.indexOf('/audio-gallery-engine.js')<output.indexOf('Original layout'));
 assert.equal(service.inject(output),output);
});
test('script routes are exact and use no-store without exposing server internals',()=>{
 const service=createAudioGallery({appDir,soundDir});
 for(const url of ['/audio-gallery.js','/audio-gallery-engine.js']){const res=response();service.handle({method:'GET',url},res);assert.equal(res.status,200);assert.match(res.headers['content-type'],/javascript/);assert.equal(res.headers['cache-control'],'no-store');assert.ok(res.body.length>100);}
 assert.equal(service.handle({method:'GET',url:'/audio-gallery-server.mjs'},response()),false);
});
