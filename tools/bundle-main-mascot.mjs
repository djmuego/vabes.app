import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const MAIN_BUNDLE_START='/* BEGIN GENERATED VABES MAIN COMPANION BUNDLE */';
export const MAIN_BUNDLE_END='/* END GENERATED VABES MAIN COMPANION BUNDLE */';
export function stripMainBundle(source){
  if(!source.startsWith(MAIN_BUNDLE_START))return source;
  const end=source.indexOf(MAIN_BUNDLE_END);
  if(end<0)throw new Error('Unclosed main companion bundle');
  return source.slice(end+MAIN_BUNDLE_END.length).replace(/^\r?\n/,'');
}
export function bundleMainMascot({root=fileURLToPath(new URL('../',import.meta.url)),check=false}={}){
  const target=path.join(root,'app/mascot/theme-settings.js'),source=fs.readFileSync(target,'utf8');
  const modules=['team-art.js','team-preference.js','companion-follow.js','live-motion.js','theme-settings-ui.js'].map(name=>fs.readFileSync(path.join(root,'app/mascot',name),'utf8').trimEnd());
  const output=MAIN_BUNDLE_START+'\n'+modules.join('\n')+'\n'+MAIN_BUNDLE_END+'\n'+stripMainBundle(source);
  if(check&&output!==source)throw new Error('Main companion bundle is stale; run node tools/bundle-main-mascot.mjs');
  if(!check&&output!==source)fs.writeFileSync(target,output,'utf8');
  return {target,changed:source!==output,bytes:Buffer.byteLength(output)};
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url))console.log(JSON.stringify(bundleMainMascot({check:process.argv.includes('--check')})));
