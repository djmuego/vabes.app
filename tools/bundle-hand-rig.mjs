import fs from 'node:fs';
const target=new URL('../app/mascot/theme-motion.js',import.meta.url);
let source=fs.readFileSync(target,'utf8');
for(const id of ['HAND_RIG','DISPLAY_WING_DEPENDENCY','ACTION_PROPS'])source=source.replace(new RegExp('/\\* VABES_'+id+'_START \\*/[\\s\\S]*?/\\* VABES_'+id+'_END \\*/\\r?\\n?'),'');
const display=fs.readFileSync(new URL('../app/display-wing-motion.js',import.meta.url),'utf8');
const actionProps=fs.readFileSync(new URL('../app/mascot/action-props.js',import.meta.url),'utf8');
fs.writeFileSync(target,'/* VABES_ACTION_PROPS_START */\n'+actionProps+'\n/* VABES_ACTION_PROPS_END */\n/* VABES_DISPLAY_WING_DEPENDENCY_START */\nif(!globalThis.VabesDisplayWingMotion){\n'+display+'\n}\n/* VABES_DISPLAY_WING_DEPENDENCY_END */\n/* VABES_HAND_RIG_START */\n'+fs.readFileSync(new URL('../app/mascot/hand-rig.js',import.meta.url),'utf8')+'\n/* VABES_HAND_RIG_END */\n'+source);
console.log('Hand rig and display adapter use the existing motion route.');
