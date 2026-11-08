import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { renderCharacter } from '../cartoon-team-v01/cartoon-five.mjs';

// This module is an isolated, deterministic vector derivative. Importing the
// family renderer does not call its guarded CLI builder or write shared assets.
export const character = Object.freeze({
  id: '09-adam', name: 'Adam', initial: 'A', family: 'pip-patch-adam',
  relation: 'elder-brother', siblings: ['07-pip', '08-patch'], group: 'reserve',
  color: '#77949a', sourceAppearanceId: 'cartoon',
  palette: Object.freeze({ main: '#986748', light: '#d3b08b', dark: '#583f34',
    edge: '#c3ac78', face: '#fff2d9', iris: '#91c9e0', armor: '#164f5d',
    accent: '#c1dfe7', crest: '#957443', crestLight: '#d1b27a' })
});

const coreParts = ['head','head-yaw','head-lift','torso','eye-left','eye-right',
  'gaze-left','gaze-right','lid-left','lid-right','brow-left','brow-right',
  'wing-left','wing-right','feet-left','feet-right','beak','jaw','mouth','identity'];
export const rig = Object.freeze({
  id: character.id, version: 1, geometry: 'native-svg-2d', viewBox: 320,
  feet: true, wings: true, hover: false,
  // Legacy wing slots hold arms. These keys match the existing scene contract.
  limbAppearance: 'short-articulated-arms-and-legs', visibleWings: false,
  requiredParts: coreParts,
  articulatedParts: ['forearm-left','forearm-right','hand-left','hand-right',
    'leg-left','leg-right','ankle-left','ankle-right','shoe-left','shoe-right'],
  headPivot: {x:160,y:158}, headYawPivot: {x:160,y:140},
  torsoPivot: {x:160,y:257}, rootPivot: {x:160,y:266}, beakPivot: {x:160,y:132},
  eyes: {left:{x:114,y:117},right:{x:206,y:117}},
  headBounds: {top:24,left:67,right:253},
  wingPivots: {left:{x:104,y:191},right:{x:216,y:191}},
  footPivots: {left:{x:127,y:254},right:{x:193,y:254}},
  footScenePivots: {left:{x:127,y:254},right:{x:193,y:254}},
  footContacts: {left:{x:124,y:274},right:{x:196,y:274}},
  armJoints: {
    left:{shoulder:{x:104,y:191},elbow:{x:87,y:214},wrist:{x:92,y:238}},
    right:{shoulder:{x:216,y:191},elbow:{x:233,y:214},wrist:{x:228,y:238}}
  },
  legJoints: {
    left:{hip:{x:127,y:254},knee:{x:127,y:261.5},ankle:{x:127,y:269}},
    right:{hip:{x:193,y:254},knee:{x:193,y:261.5},ankle:{x:193,y:269}}
  },
  compatibility: {
    handRig: 'app/mascot/hand-rig.js', handRigVersion: 2, natural: false,
    installBehavior: 'rebuilds the canonical arm and foot slot contents',
    sceneIntegration: 'not installed; descriptor and anchors only',
    ankleAfterInstall: 'pose() exposes feet-*.dataset.ankleX and ankleY'
  }
});

function replaceOnce(source, before, after) {
  const count = source.split(before).length - 1;
  if (count !== 1) throw new Error(`Family source changed: expected one match, found ${count}: ${before.slice(0,60)}`);
  return source.replace(before, after);
}

// A small balanced-group replacement preserves every nested rig part and avoids
// matching an inner closing tag as the end of a torso or head wrapper.
function replaceGroup(source, part, replacement) {
  const start = source.indexOf(`<g data-part="${part}"`);
  if (start < 0) throw new Error('Missing family group: '+part);
  const tags = /<g\b[^>]*>|<\/g>/g;
  tags.lastIndex = start;
  let depth = 0, match;
  while ((match = tags.exec(source))) {
    depth += match[0].startsWith('</') ? -1 : 1;
    if (depth === 0) return source.slice(0,start)+replacement+source.slice(tags.lastIndex);
  }
  throw new Error('Unbalanced family group: '+part);
}

function shortArm(side) {
  const sign=side==='left'?-1:1, x=160+sign*56, y=191;
  const ex=x+sign*17, ey=214, hx=x+sign*12, hy=238, color=character.color;
  return `<g data-part="wing-${side}" data-limb="arm" data-arm-pivot-x="${x}" data-arm-pivot-y="${y}" data-arm-tip-x="${hx}" data-arm-tip-y="${hy}">
  <path d="M${x} ${y}Q${x+sign*15} ${y+7} ${ex} ${ey}" stroke="${color}" stroke-width="7" stroke-linecap="round"/>
  <circle cx="${x}" cy="${y}" r="4" fill="#e5d4b2" stroke="${color}"/>
  <g data-part="forearm-${side}"><path d="M${ex} ${ey}Q${ex+sign*2} ${ey+12} ${hx} ${hy-5}" stroke="${color}" stroke-width="6" stroke-linecap="round"/>
  <circle cx="${ex}" cy="${ey}" r="3.4" fill="#e5d4b2" stroke="${color}"/>
  <g data-part="hand-${side}"><path d="M${hx-6} ${hy-6}Q${hx-9} ${hy+7} ${hx} ${hy+8}Q${hx+9} ${hy+6} ${hx+6} ${hy-5}Z" fill="#eee4ce" stroke="${color}" stroke-width="1.5"/>
  <path d="M${hx-2} ${hy}v4M${hx+2} ${hy}v4" stroke="${color}" stroke-width=".9" stroke-linecap="round"/></g></g></g>`;
}

function shortLeg(side) {
  const sign=side==='left'?-1:1, x=160+sign*33, y=254, fy=269, color=character.color;
  return `<g data-part="feet-${side}" data-limb="leg" data-ankle-x="${x}" data-ankle-y="${fy}">
  <path data-part="leg-${side}" d="M${x} ${y}L${x} ${fy}" stroke="${color}" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>
  <circle cx="${x}" cy="261.5" r="2.5" fill="#e2d2b2" stroke="${color}"/>
  <g data-part="shoe-${side}"><circle data-part="ankle-${side}" cx="${x}" cy="${fy}" r="2.7" fill="#c3ac78" stroke="${color}"/>
  <path d="M${x-sign*6} ${fy-3}Q${x+sign*11} ${fy-5} ${x+sign*13} ${fy+5}L${x-sign*6} ${fy+5}Z" fill="#e2d2b2" stroke="${color}" stroke-width="1.4" stroke-linejoin="round"/></g></g>`;
}

function elderTorso() {
  return `<g data-part="torso">
  <path d="M110 157Q160 144 210 157Q231 193 218 235Q201 264 160 269Q119 264 102 235Q89 193 110 157Z" fill="url(#plumage)" stroke="${character.palette.dark}" stroke-width="2"/>
  <path d="M119 169Q160 181 201 169Q218 211 197 244Q160 264 123 244Q102 211 119 169Z" fill="url(#ivory)"/>
  <path d="M121 182L139 198L160 187L181 198L199 182L192 239L160 257L128 239Z" fill="url(#metal)" stroke="url(#trim)" stroke-width="1.4"/>
  <path d="M128 185L140 196M192 185L180 196M136 252Q160 263 184 252" stroke="${character.palette.edge}" stroke-width="1.5" stroke-linecap="round"/>
  <g data-part="identity"><path d="M137 204Q160 198 183 204L182 242Q160 258 138 242Z" fill="url(#metal)" stroke="url(#trim)" stroke-width="1.7"/>
  <path data-glyph="A" d="M143 247L155 211H165L177 247H169L166 237H154L151 247ZM156 230H164L160 217Z" fill="${character.palette.face}" fill-rule="evenodd"/>
  <path d="M142 208H148M172 208H178" stroke="${character.palette.accent}" stroke-width="1.8" stroke-linecap="round"/></g>
  </g>`;
}

export function renderAdam(namespace='adam') {
  // Patch is the round sibling base. All replacements are build-time artwork,
  // with independent geometry for the elder torso, crest and limb groups.
  let source=renderCharacter('08-patch','family');
  source=replaceOnce(source,'data-character="08-patch" data-shared-base="pip-patch-v1"',`data-character="${character.id}" data-family="${character.family}" data-hand-color="${character.color}"`);
  source=replaceOnce(source,'Патч · P · мультяшный облик','Adam · A · старший брат Pip и Patch');
  const palette={'#9c87c3':character.palette.main,'#dfccf3':character.palette.light,
    '#5d4d85':character.palette.dark,'#e5d1ff':character.palette.edge,
    '#fff8ff':character.palette.face,'#77c677':character.palette.iris,
    '#35354e':character.palette.armor,'#b9a3ed':character.palette.accent};
  source=source.replace(/#[a-fA-F0-9]{6}\b/g,color=>palette[color]||color);
  // Work on unnamespaced ids until the final pass, to keep every reference local.
  source=source.replace(/family-/g,'');
  source=replaceGroup(source,'crest',`<g data-part="crest"><path d="M129 65Q126 49 141 37Q163 20 197 29Q203 31 207 35Q198 45 180 47Q191 51 190 62Z" fill="${character.palette.crest}" stroke="${character.palette.dark}" stroke-width="1.8"/><path d="M140 49Q162 30 193 34M148 56Q164 45 180 44" stroke="${character.palette.crestLight}" stroke-width="1.7" stroke-linecap="round"/></g>`);
  source=replaceGroup(source,'torso',elderTorso());
  for(const side of ['left','right']) {
    source=replaceGroup(source,'wing-'+side,shortArm(side));
    source=replaceGroup(source,'feet-'+side,shortLeg(side));
  }
  // Glacier irises use their own colors rather than borrowing body plumage.
  source=replaceOnce(source,'<radialGradient id="iris" cx=".4" cy=".34" r=".7"><stop stop-color="'+character.palette.light+'"/><stop offset=".5" stop-color="'+character.palette.iris+'"/><stop offset="1" stop-color="'+character.palette.dark+'"/></radialGradient>',
    '<radialGradient id="iris" cx=".4" cy=".34" r=".7"><stop stop-color="#d7f5fa"/><stop offset=".5" stop-color="#91c9e0"/><stop offset="1" stop-color="#356479"/></radialGradient>');
  const prefix=String(namespace).replace(/[^a-zA-Z0-9_-]/g,'')||'adam';
  return source.replace(/id="([^"]+)"/g,(_,id)=>`id="${prefix}-${id}"`)
    .replace(/url\(#([^)]+)\)/g,(_,id)=>`url(#${prefix}-${id})`)
    .replace('aria-labelledby="name"',`aria-labelledby="${prefix}-name"`);
}

export function build(directory=dirname(fileURLToPath(import.meta.url))) {
  mkdirSync(directory,{recursive:true});
  const svg=renderAdam();
  writeFileSync(join(directory,'adam-2d.svg'),svg+'\n','utf8');
  writeFileSync(join(directory,'rig.json'),JSON.stringify(rig,null,2)+'\n','utf8');
  writeFileSync(join(directory,'preview-2d.html'),`<!doctype html><html lang="ru"><meta charset="utf-8"><title>Adam · 2D</title><style>html,body{margin:0;width:640px;height:640px;background:#f3eee4}body{display:grid;place-items:center}svg{display:block;width:640px;height:640px}</style>${svg}</html>\n`,'utf8');
  return ['adam-2d.svg','rig.json','preview-2d.html'].map(file=>join(directory,file));
}

if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)) {
  for(const path of build()) process.stdout.write(path+'\n');
}
