import fs from 'node:fs';
import vm from 'node:vm';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

// Replace only the Home source block; preserve every other shared embedded module.
const root=fileURLToPath(new URL('../',import.meta.url));
const target=path.join(root,'app/index.html');
const sources=['app/home-console-art.js','app/project-icons.js','app/provider-logos.js','app/home-layout-presets.js','app/home-ship-model.js','app/home-layout.js','app/home-solar-podium.js','app/home-ships.js','app/home-luna-scene-runtime.js','app/home-sphere.js','app/home-energy-pipeline.js','app/home-galaxy.js','app/home-console.js','app/home-agent-skeleton.js','app/home-agent-menu.js','app/home-assistants.js','app/home-fleet.js','app/home-routing.js','app/home-route-geometry.js','app/home-map-actions.js','app/home-connections.js','app/home-default-mesh.js','app/home-link-anim.js','app/home-reserves.js','app/home-boat-visits.js','app/home-crew-motion.js','app/flow-home.js'].map(file=>fs.readFileSync(path.join(root,file),'utf8').trim());
const shipVariants=['01-classic','02-sealed','03-compact','04-honeycomb','05-flagship'];
sources.unshift('globalThis.VabesShipArt=Object.freeze('+JSON.stringify(Object.fromEntries(shipVariants.map(id=>[id,'data:image/svg+xml;base64,'+Buffer.from(fs.readFileSync(path.join(root,'brand/mascot/ship-hulls-v06',id+'-opaque.svg'),'utf8').replace(/\s+xlink:href="[^"]*"/g,'')).toString('base64')])) )+');');
sources.splice(1,0,'globalThis.VabesShipArt=Object.freeze({...globalThis.VabesShipArt,...'+JSON.stringify(Object.fromEntries([["06-solar-seven",7],["07-solar-eight",8],["08-solar-circle","hierarchy-7"]].map(([id,n])=>[id,'data:image/svg+xml;base64,'+fs.readFileSync(path.join(root,'brand/mascot/solar-podium-v01','solar-'+n+'-opaque.svg')).toString('base64')])) )+'});');
sources.splice(2,0,'globalThis.VabesShipArt=Object.freeze({...globalThis.VabesShipArt,"09-solar-orbit":'+JSON.stringify('data:image/svg+xml;base64,'+fs.readFileSync(path.join(root,'brand/mascot/solar-orbit-v01/solar-orbit-7-opaque.svg')).toString('base64'))+'});');
const start='/* VABES_HOME_CONSOLE_START */',end='/* VABES_HOME_CONSOLE_END */';
const source=fs.readFileSync(target,'utf8');
const withoutBundle=source.replace(/\/\* VABES_HOME_CONSOLE_START \*\/[\s\S]*?\/\* VABES_HOME_CONSOLE_END \*\/\r?\n?/g,'');
const pattern=/\/\* Read-only home flow\. The host owns navigation; no network or process actions\. \*\/[\s\S]*?globalThis\.VabesFlowHome = Object\.freeze\(\{derive, mount\}\);\s*\}\)\(\);/g;
const matches=[...withoutBundle.matchAll(pattern)];
if(matches.length!==1)throw new Error('Expected one existing embedded Home implementation');
const bundle=start+'\n'+sources.slice(0,-1).join('\n')+'\n'+end+'\n';
const output=withoutBundle.replace(pattern,()=>bundle+sources.at(-1));
for(const match of output.matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/g))new vm.Script(match[1],{filename:'home-embedded.js'});
const outputArg=process.argv.indexOf('--output');
if(outputArg>=0){
 const destination=path.resolve(root,process.argv[outputArg+1]||'.tmp/ship-map-qa/index-source.html');
 if(!destination.startsWith(path.join(root,'.tmp')+path.sep))throw new Error('QA output must stay within project .tmp');
 fs.mkdirSync(path.dirname(destination),{recursive:true});fs.writeFileSync(destination,output);console.log(JSON.stringify({prepared:destination,liveHTMLChanged:false}));
}else if(process.argv.includes('--check')){
 if(output!==source)throw new Error('Embedded console or Home differs from released source');
 console.log('Console and Home match released sources; unrelated modules are preserved.');
}else{
 const backup=path.join(root,'.tmp/console-integration-qa/index-before-console.html');
 if(!fs.existsSync(backup)){fs.mkdirSync(path.dirname(backup),{recursive:true});fs.writeFileSync(backup,source);}
 if(fs.readFileSync(target,'utf8')!==source)throw new Error('Concurrent index change detected; retry with fresh sources instead of overwriting');
 fs.writeFileSync(target,output);
 console.log(JSON.stringify({updated:'app/index.html',modules:sources.length,bytes:Buffer.byteLength(output),serverRestart:false}));
}
