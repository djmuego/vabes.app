import { mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join, resolve } from 'node:path';

// Native vector siblings for the existing Vabes SVG family. No runtime hooks.
export const characters = Object.freeze([
  { id: '02-bid', name: 'Bik', initial: 'B', kind: 'bid', main: '#b77642', light: '#e7bb83', dark: '#704526', edge: '#f5d6a1', face: '#fff0cf', iris: '#dca23e', armor: '#303b43', accent: '#ffb25e' },
  { id: '04-ori', name: 'Ори', initial: 'O', kind: 'ori', main: '#253954', light: '#58769b', dark: '#111e34', edge: '#adc9ec', face: '#f1eddd', iris: '#e2b554', armor: '#182842', accent: '#77aaff' },
  { id: '06-sofa', name: 'Софа', initial: 'S', kind: 'sofa', main: '#795943', light: '#b99a76', dark: '#463b38', edge: '#d5b786', face: '#fff4df', iris: '#b39154', armor: '#343d60', accent: '#bcb8f1' },
  { id: '07-pip', name: 'Пип', initial: 'P', kind: 'twin', crest: 'upright', main: '#5eaa99', light: '#b5e5d6', dark: '#306758', edge: '#bdebdc', face: '#f5fff4', iris: '#77c677', armor: '#253e42', accent: '#9ae5bb' },
  { id: '08-patch', name: 'Патч', initial: 'P', kind: 'twin', crest: 'swept', main: '#9c87c3', light: '#dfccf3', dark: '#5d4d85', edge: '#e5d1ff', face: '#fff8ff', iris: '#77c677', armor: '#35354e', accent: '#b9a3ed' }
].map(Object.freeze));

// Coordinates are in the unscaled 320-unit artwork, not screen pixels.
const commonParts = Object.freeze(['head','head-yaw','head-lift','torso','eye-left','eye-right','gaze-left','gaze-right','lid-left','lid-right','brow-left','brow-right','wing-left','wing-right','feet-left','feet-right','beak','jaw','mouth','identity']);
const rigSpec = {
  '02-bid': {eyes:{left:{x:111,y:119},right:{x:209,y:119}},wingPivots:{left:{x:105,y:168},right:{x:215,y:168}},headBounds:{top:46,left:57,right:263}},
  '04-ori': {eyes:{left:{x:116,y:117},right:{x:204,y:117}},wingPivots:{left:{x:118,y:165},right:{x:202,y:165}},headBounds:{top:23,left:76,right:244}},
  '06-sofa':{eyes:{left:{x:111,y:120},right:{x:209,y:120}},wingPivots:{left:{x:109,y:170},right:{x:211,y:170}},headBounds:{top:48,left:60,right:260}},
  '07-pip': {eyes:{left:{x:114,y:117},right:{x:206,y:117}},wingPivots:{left:{x:112,y:175},right:{x:208,y:175}},headBounds:{top:29,left:67,right:253}},
  '08-patch':{eyes:{left:{x:114,y:117},right:{x:206,y:117}},wingPivots:{left:{x:112,y:175},right:{x:208,y:175}},headBounds:{top:30,left:67,right:253}}
};
function deepFreeze(value){for(const item of Object.values(value))if(item&&typeof item==='object')deepFreeze(item);return Object.freeze(value);}
export const rigs = deepFreeze(Object.fromEntries(Object.entries(rigSpec).map(([id,spec])=>[id,{
  feet:true,wings:true,hover:false,requiredParts:commonParts,viewBox:320,
  headPivot:{x:160,y:158},headYawPivot:{x:160,y:140},torsoPivot:{x:160,y:257},rootPivot:{x:160,y:266},beakPivot:{x:160,y:132},
  footPivots:{left:{x:124,y:274},right:{x:196,y:274}},footScenePivots:{left:{x:125,y:265},right:{x:198,y:265}},
  footContacts:{left:{x:125,y:281},right:{x:198,y:281}},...spec
}])));
export const capabilities = id => rigs[id] || null;

const letters = {
  B: 'M149 211H160C172 211 175 225 165 229C178 232 175 247 161 247H149V211ZM156 217V226H160C166 226 166 217 160 217H156ZM156 232V241H161C169 241 169 232 161 232H156Z',
  O: 'M160 210C141 210 141 248 160 248C179 248 179 210 160 210ZM160 217C169 217 169 241 160 241C151 241 151 217 160 217Z',
  S: 'M171 216C165 208 149 209 147 220C145 229 154 232 162 234C169 236 166 242 160 242C155 242 152 239 150 237L145 242C151 250 168 251 173 240C179 225 153 228 154 221C155 215 163 215 167 221Z',
  P: 'M149 211H160C180 211 180 234 160 234H156V247H149V211ZM156 218V227H160C170 227 170 218 160 218H156Z'
};

function defs(c) {
  return `<defs>
  <linearGradient id="plumage" x1="85" y1="42" x2="224" y2="263" gradientUnits="userSpaceOnUse"><stop stop-color="${c.light}"/><stop offset=".48" stop-color="${c.main}"/><stop offset="1" stop-color="${c.dark}"/></linearGradient>
  <linearGradient id="feather" x1="90" y1="167" x2="225" y2="264" gradientUnits="userSpaceOnUse"><stop stop-color="${c.main}"/><stop offset="1" stop-color="${c.dark}"/></linearGradient>
  <linearGradient id="ivory" x1="111" y1="65" x2="193" y2="229" gradientUnits="userSpaceOnUse"><stop stop-color="#fffef8"/><stop offset=".55" stop-color="${c.face}"/><stop offset="1" stop-color="${c.edge}"/></linearGradient>
  <linearGradient id="metal" x1="107" y1="192" x2="205" y2="260" gradientUnits="userSpaceOnUse"><stop stop-color="${c.armor}"/><stop offset=".44" stop-color="${c.armor}"/><stop offset="1" stop-color="#172229"/></linearGradient>
  <linearGradient id="trim" x1="81" y1="74" x2="234" y2="264" gradientUnits="userSpaceOnUse"><stop stop-color="#fff7da"/><stop offset=".43" stop-color="${c.edge}"/><stop offset="1" stop-color="${c.main}"/></linearGradient>
  <radialGradient id="iris" cx=".4" cy=".34" r=".7"><stop stop-color="${c.light}"/><stop offset=".5" stop-color="${c.iris}"/><stop offset="1" stop-color="${c.dark}"/></radialGradient>
  <linearGradient id="beak" x1="151" y1="139" x2="169" y2="165" gradientUnits="userSpaceOnUse"><stop stop-color="#fff2c7"/><stop offset=".5" stop-color="#d9ad64"/><stop offset="1" stop-color="#8c633b"/></linearGradient>
</defs>`;
}

function eye(cx, cy, side, rx = 34, ry = 39) {
  return `<g data-part="eye-${side}">
  <ellipse cx="${cx}" cy="${cy}" rx="${rx + 3}" ry="${ry + 3}" fill="url(#trim)"/>
  <ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="#232c2b"/>
  <defs><clipPath id="eye-window-${side}"><ellipse cx="${cx}" cy="${cy}" rx="${rx - 1}" ry="${ry - 1}"/></clipPath></defs><g clip-path="url(#eye-window-${side})"><g data-part="gaze-${side}"><ellipse cx="${cx}" cy="${cy}" rx="${rx - 3}" ry="${ry - 3}" fill="url(#iris)"/><ellipse cx="${cx + 1}" cy="${cy + 1}" rx="${rx - 11}" ry="${ry - 8}" fill="#111e23"/><ellipse cx="${cx - 6}" cy="${cy - 13}" rx="7" ry="9" fill="#fffdf7"/><circle cx="${cx + 8}" cy="${cy + 13}" r="2.1" fill="#f4fff3" opacity=".75"/></g></g>
</g><g data-part="lid-${side}" opacity="0"><ellipse cx="${cx}" cy="${cy}" rx="${rx + 1}" ry="${ry + 1}" fill="url(#ivory)"/><path d="M${cx-rx+4} ${cy+3}Q${cx} ${cy+19} ${cx+rx-4} ${cy+3}" stroke="url(#plumage)" stroke-width="3.5" stroke-linecap="round"/></g>`;
}

function feet() {
  return `<g data-part="feet-left"><path d="M124 255V274" stroke="url(#trim)" stroke-width="9" stroke-linecap="round"/><path d="M123 272Q114 269 108 278L120 277L125 281L130 277L139 279Q137 269 128 272" fill="url(#trim)" stroke="url(#plumage)" stroke-width="1.3"/></g>
<g data-part="feet-right"><path d="M196 255V274" stroke="url(#trim)" stroke-width="9" stroke-linecap="round"/><path d="M195 272Q187 268 181 279L193 277L198 281L203 277L213 279Q211 269 201 272" fill="url(#trim)" stroke="url(#plumage)" stroke-width="1.3"/></g>`;
}

function badge(c, y = 0) {
  return `<g data-part="identity" transform="translate(0 ${y})"><path d="M137 204Q160 198 183 204L182 242Q160 258 138 242Z" fill="url(#metal)" stroke="url(#trim)" stroke-width="1.7"/><path d="${letters[c.initial]}" fill="${c.face}" fill-rule="evenodd"/><path d="M142 208H148M172 208H178" stroke="${c.accent}" stroke-width="1.8" stroke-linecap="round"/></g>`;
}

function body(c) {
  if (c.kind === 'ori') return `<g data-part="torso"><path d="M116 161Q160 149 204 161L211 208Q207 252 160 269Q113 252 109 208Z" fill="url(#ivory)" stroke="url(#plumage)" stroke-width="2"/><path d="M119 173L141 196L160 183L179 196L201 173L190 227Q160 247 130 227Z" fill="url(#plumage)"/>${badge(c,3)}<path d="M126 249L134 254M194 249L186 254" stroke="${c.accent}" stroke-width="2" stroke-linecap="round"/></g>`;
  if (c.kind === 'bid') return `<g data-part="torso"><path d="M103 164Q160 150 217 164Q243 204 224 245Q160 277 96 245Q76 204 103 164Z" fill="url(#plumage)" stroke="${c.dark}" stroke-width="2"/><path d="M112 175Q160 190 208 175L216 218Q208 251 160 261Q112 251 104 218Z" fill="url(#ivory)"/><path d="M109 184L130 198L125 245L108 239L100 213Z M211 184L190 198L195 245L212 239L220 213Z" fill="url(#metal)" stroke="url(#trim)" stroke-width="1.5"/>${badge(c)}<path d="M106 210L116 214M214 210L204 214" stroke="${c.accent}" stroke-width="3" stroke-linecap="round"/></g>`;
  if (c.kind === 'sofa') return `<g data-part="torso"><path d="M110 162Q160 148 210 162Q238 190 220 233Q201 259 160 264Q119 259 100 233Q82 190 110 162Z" fill="url(#plumage)" stroke="${c.dark}" stroke-width="2"/><path d="M118 172Q160 186 202 172Q221 212 197 242Q160 261 123 242Q99 212 118 172Z" fill="url(#ivory)"/><path d="M116 174L133 195L160 180L187 195L204 174L195 219L160 237L125 219Z" fill="url(#metal)" stroke="url(#trim)" stroke-width="1.3"/>${badge(c)}<path d="M137 252Q160 258 183 252" stroke="${c.edge}" stroke-width="1.4"/></g>`;
  return `<g data-part="torso"><path d="M112 166Q160 153 208 166Q233 193 219 230Q201 259 160 263Q119 259 101 230Q87 193 112 166Z" fill="url(#plumage)" stroke="${c.dark}" stroke-width="2"/><path d="M120 176Q160 188 200 176Q218 210 197 239Q160 259 123 239Q102 210 120 176Z" fill="url(#ivory)"/><path d="M123 190L139 203L160 193L181 203L197 190L190 235L160 251L130 235Z" fill="url(#metal)" stroke="url(#trim)" stroke-width="1.4"/>${badge(c)}<path d="M114 211L118 223M206 211L202 223" stroke="${c.accent}" stroke-width="2.1" stroke-linecap="round"/></g>`;
}

function wings(c) {
  const shapes = {
    bid: ['M105 168Q72 169 67 211L70 244Q90 239 102 219L100 238Q119 223 122 193Z', 'M111 178Q86 188 78 223M108 194L89 228'],
    ori: ['M118 165Q91 181 89 216L87 253Q111 238 123 209L119 239Q137 212 136 187Z', 'M118 179Q102 202 98 230M124 194L110 224'],
    sofa: ['M109 170Q77 180 76 214L82 241Q102 231 116 212L112 239Q132 219 130 192Z', 'M109 181Q91 198 87 224M119 198L100 226'],
    twin: ['M112 175Q84 183 86 212L91 237Q108 231 119 213L117 236Q133 220 132 196Z', 'M111 187Q99 201 97 221M121 201L108 226']
  };
  const [outline, lines] = shapes[c.kind];
  const wing = side => `<g data-part="wing-${side}"><g${side === 'right' ? ' transform="translate(320 0) scale(-1 1)"' : ''}><path d="${outline}" fill="url(#feather)" stroke="url(#trim)" stroke-width="1.7"/><path d="${lines}" stroke="${c.edge}" stroke-opacity=".65" stroke-width="1.2" stroke-linecap="round"/><path d="${c.kind==='ori'?'M118 165Q99 174 95 190L121 181Z':'M111 173Q91 177 85 193L114 184Z'}" fill="url(#trim)"/></g></g>`;
  return wing('left') + wing('right');
}

function crest(c) {
  if (c.kind === 'ori') return `<path d="M94 81Q85 52 83 23Q106 29 122 72L160 92L198 72Q214 29 237 23Q235 52 226 81" fill="url(#plumage)" stroke="url(#trim)" stroke-width="2"/><path d="M94 39L106 66M226 39L214 66" stroke="${c.accent}" stroke-width="3" stroke-linecap="round"/>`;
  if (c.kind === 'bid') return `<path d="M85 75Q82 56 98 48Q113 42 121 59M199 59Q208 42 222 48Q238 57 235 75" fill="url(#plumage)" stroke="${c.dark}" stroke-width="1.8"/>`;
  if (c.kind === 'sofa') return `<path d="M86 82Q74 62 88 48Q100 67 125 67M195 67Q220 67 232 48Q246 62 234 82" fill="url(#plumage)" stroke="url(#trim)" stroke-width="1.7"/>`;
  return c.crest === 'upright'
    ? `<g data-part="crest"><path d="M135 62Q131 49 139 42Q143 47 148 48Q147 32 158 29Q168 31 168 46Q177 37 184 43Q192 51 184 64Z" fill="url(#plumage)" stroke="${c.dark}" stroke-width="1.7"/><path d="M156 35Q161 45 159 53" stroke="${c.edge}" stroke-width="1.7" stroke-linecap="round"/></g>`
    : `<g data-part="crest"><path d="M134 62Q133 48 145 39Q167 23 192 36Q188 45 172 47Q185 49 186 60Z" fill="url(#plumage)" stroke="${c.dark}" stroke-width="1.7"/><path d="M146 48Q161 36 181 37" stroke="${c.edge}" stroke-width="1.7" stroke-linecap="round"/></g>`;
}

function head(c) {
  let shell, face, eyes, browY;
  if (c.kind === 'bid') {
    shell='M69 78Q88 50 126 57Q160 47 194 57Q232 50 251 78Q275 118 250 156Q225 186 160 187Q95 186 70 156Q45 118 69 78Z';
    face='M79 81Q107 67 135 86L160 108L185 86Q213 67 241 81Q258 114 238 145Q211 171 177 151L160 137L143 151Q109 171 82 145Q62 114 79 81Z';
    eyes=eye(111,119,'left',34,38)+eye(209,119,'right',34,38);browY=82;
  } else if (c.kind === 'ori') {
    shell='M86 78Q111 56 141 65L160 73L179 65Q209 56 234 78Q253 109 236 144Q213 174 160 184Q107 174 84 144Q67 109 86 78Z';
    face='M91 82Q117 70 141 92L160 116L179 92Q203 70 229 82Q243 112 224 140Q202 161 177 145L160 132L143 145Q118 161 96 140Q77 112 91 82Z';
    eyes=eye(116,117,'left',30,37)+eye(204,117,'right',30,37);browY=83;
  } else if (c.kind === 'sofa') {
    shell='M69 82Q82 53 120 58Q160 44 200 58Q238 53 251 82Q269 118 249 150Q221 182 160 187Q99 182 71 150Q51 118 69 82Z';
    face='M79 86Q103 66 136 89L160 108L184 89Q217 66 241 86Q258 120 233 147Q209 170 178 151L160 137L142 151Q111 170 87 147Q62 120 79 86Z';
    eyes=eye(111,120,'left',32,37)+eye(209,120,'right',32,37);browY=82;
  } else {
    shell='M78 81Q95 55 128 61Q160 53 192 61Q225 55 242 81Q262 117 244 148Q221 177 160 184Q99 177 76 148Q58 117 78 81Z';
    face='M85 85Q109 68 137 88L160 108L183 88Q211 68 235 85Q251 116 229 142Q207 162 178 147L160 133L142 147Q113 162 91 142Q69 116 85 85Z';
    eyes=eye(114,117,'left',31,36)+eye(206,117,'right',31,36);browY=82;
  }
  const glasses = c.kind === 'sofa' ? `<g data-part="glasses" fill="none" stroke-linecap="round"><circle cx="111" cy="120" r="40" stroke="#292c45" stroke-width="5"/><circle cx="209" cy="120" r="40" stroke="#292c45" stroke-width="5"/><path d="M152 117Q160 110 168 117M71 114L65 111M249 114L255 111" stroke="#292c45" stroke-width="5"/><path d="M87 92Q106 79 123 87M185 92Q204 79 221 87" stroke="${c.edge}" stroke-width="1.4" opacity=".9"/><path d="M244 136Q249 156 239 166" stroke="${c.edge}" stroke-width="1.4"/><circle cx="237" cy="170" r="2.2" fill="${c.edge}" stroke="none"/></g>` : '';
  const left = c.kind==='ori'?92:79, right=320-left;
  return `<g data-part="head-lift"><g data-part="head-yaw"><g data-part="head">${crest(c)}<path d="${shell}" fill="url(#plumage)" stroke="${c.dark}" stroke-width="2.3"/><path d="${face}" fill="url(#ivory)" stroke="url(#trim)" stroke-width="1.3"/><path d="M${left+6} ${browY-7}Q116 64 142 88L160 101L178 88Q204 64 ${right-6} ${browY-7}L210 78L180 100L160 121L140 100L110 78Z" fill="url(#plumage)"/><g data-part="brow-left"><path d="M${left} ${browY+9}Q111 ${browY-5} 140 ${browY+8}" stroke="url(#trim)" stroke-width="3.1" stroke-linecap="round"/></g><g data-part="brow-right"><path d="M180 ${browY+8}Q209 ${browY-5} ${right} ${browY+9}" stroke="url(#trim)" stroke-width="3.1" stroke-linecap="round"/></g>${eyes}${glasses}<path d="M90 156L108 165M230 156L212 165" stroke="${c.edge}" stroke-opacity=".5" stroke-width="1.2" stroke-linecap="round"/><ellipse data-part="mouth" cx="160" cy="153" rx="6" ry="8" fill="#3b2f2b" opacity="0"/><path data-part="jaw" d="M153 150L160 161L167 150L160 169Z" fill="url(#beak)"/><g data-part="beak"><path d="M160 132Q173 139 169 149L160 162L151 149Q147 139 160 132Z" fill="url(#beak)" stroke="#9c794c" stroke-width="1"/><path d="M160 135V156L154 145Z" fill="#fff5d5"/></g></g></g></g>`;
}

export function renderCharacter(id, namespace = id) {
  const c = characters.find(entry => entry.id === id);
  if (!c) throw new Error('Unknown cartoon character: ' + id);
  const prefix = namespace.replace(/[^a-zA-Z0-9_-]/g, '') || c.id;
  const twin = c.kind === 'twin' ? ' data-shared-base="pip-patch-v1"' : '';
  const markup = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 320" fill="none" role="img" aria-labelledby="name" class="vct-art" data-character="${c.id}"${twin}>
<title id="name">${c.name} · ${c.initial} · мультяшный облик</title>
${defs(c)}
<ellipse data-part="shadow" cx="160" cy="284" rx="58" ry="4" fill="#0d1820" opacity=".12"/>
${feet()}
${wings(c)}
${body(c)}
${head(c)}
</svg>`;
  return markup.replace(/id="([^"]+)"/g, (_, value) => `id="${prefix}-${value}"`).replace(/url\(#([^)]+)\)/g, (_, value) => `url(#${prefix}-${value})`).replace('aria-labelledby="name"', `aria-labelledby="${prefix}-name"`);
}

export function build(directory = dirname(fileURLToPath(import.meta.url))) {
  const art = join(directory, 'art');
  mkdirSync(art, { recursive: true });
  for (const c of characters) writeFileSync(join(art, c.id + '.svg'), renderCharacter(c.id) + '\n', 'utf8');
  return characters.map(c => join(art, c.id + '.svg'));
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  for (const path of build()) process.stdout.write(path + '\n');
}
