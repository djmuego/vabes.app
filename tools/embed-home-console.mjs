import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

// Replace only the Home source block; preserve every other shared embedded module.
const root=fileURLToPath(new URL('../',import.meta.url));
const target=path.join(root,'app/index.html');
const sources=['app/home-console-art.js','app/project-icons.js','app/provider-logos.js','app/home-console.js','app/home-four-perches-ui.js','app/flow-home.js'].map(file=>fs.readFileSync(path.join(root,file),'utf8').trim());
const start='/* VABES_HOME_CONSOLE_START */',end='/* VABES_HOME_CONSOLE_END */';
const source=fs.readFileSync(target,'utf8');
const withoutBundle=source.replace(/\/\* VABES_HOME_CONSOLE_START \*\/[\s\S]*?\/\* VABES_HOME_CONSOLE_END \*\/\r?\n?/g,'');
const pattern=/\/\* Read-only home flow\. The host owns navigation; no network or process actions\. \*\/[\s\S]*?globalThis\.VabesFlowHome = Object\.freeze\(\{derive, mount\}\);\s*\}\)\(\);/g;
const matches=[...withoutBundle.matchAll(pattern)];
if(matches.length!==1)throw new Error('Expected one existing embedded Home implementation');
const bundle=start+'\n'+sources.slice(0,-1).join('\n')+'\n'+end+'\n';
const output=withoutBundle.replace(pattern,bundle+sources.at(-1));
if(process.argv.includes('--check')){
 if(output!==source)throw new Error('Embedded console or Home differs from released source');
 console.log('Console and Home match released sources; unrelated modules are preserved.');
}else{
 const backup=path.join(root,'.tmp/console-integration-qa/index-before-console.html');
 if(!fs.existsSync(backup)){fs.mkdirSync(path.dirname(backup),{recursive:true});fs.writeFileSync(backup,source);}
 fs.writeFileSync(target,output);
 console.log(JSON.stringify({updated:'app/index.html',modules:sources.length,bytes:Buffer.byteLength(output),serverRestart:false}));
}
