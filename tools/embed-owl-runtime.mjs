import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import crypto from 'node:crypto';
import {fileURLToPath} from 'node:url';
const root=fileURLToPath(new URL('../',import.meta.url)),target=path.join(root,'app/index.html'),runtime=fs.readFileSync(path.join(root,'widget/vabes-owl.js'),'utf8').trimEnd(),source=fs.readFileSync(target,'utf8'),hash=s=>crypto.createHash('sha256').update(s).digest('hex');
const marker='/* Shared vector companion. No automatic network requests or process controls. */',ending="if(!customElements.get('vabes-owl'))customElements.define('vabes-owl',VabesOwl);";
if(source.split(marker).length!==2||source.split(ending).length!==2)throw Error('Expected exactly one marked owl component');
const start=source.indexOf(marker),registration=source.indexOf(ending,start),end=source.indexOf('})();',registration)+5;if(end<5)throw Error('Missing component end');
new vm.Script(runtime,{filename:'vabes-owl.js'});
const before=source.slice(start,end),output=source.slice(0,start)+runtime+source.slice(end);
for(const m of output.matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/g))new vm.Script(m[1],{filename:'inline-after-owl-runtime.js'});
const prefix=hash(source.slice(0,start)),suffix=hash(source.slice(end));if(hash(output.slice(0,start))!==prefix||hash(output.slice(start+runtime.length))!==suffix)throw Error('Unrelated region changed');
if(process.argv.includes('--check')){if(before!==runtime)throw Error('Inline owl runtime is stale');console.log('Inline owl runtime matches source; all unrelated regions preserved.');}
else if(output!==source){if(hash(fs.readFileSync(target,'utf8'))!==hash(source))throw Error('Concurrent index change; retry fresh');const out=path.join(root,'.tmp/prop-motion-v03-qa/follow');fs.mkdirSync(out,{recursive:true});fs.writeFileSync(path.join(out,'inline-owl-before.js'),before);fs.writeFileSync(target,output);fs.writeFileSync(path.join(out,'inline-delivery.json'),JSON.stringify({updated:true,runtimeSha:hash(runtime),prefixSha:prefix,suffixSha:suffix,indexBefore:hash(source),indexAfter:hash(output),serverRestart:false,homeBundleUntouched:true},null,2));console.log(JSON.stringify({updated:'app/index.html',runtimeBytes:Buffer.byteLength(runtime),unrelatedRegionsPreserved:true,serverRestart:false}));}else console.log('Inline owl runtime is current.');
