import { CENTRE_WELL, glslFloat, PHOTO_BRIGHTNESS, SEAM_SOFTEN, SPHERE_BODY_GAIN, SPHERE_CLIP, SPHERE_CORE_LIFT, SPHERE_SHADOW_FLOOR } from './scene-tuning';

export const IMAGE_CORE_VERTEX = 'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}';

/**
 * The photo sphere. Over the old rc36 shader (volume, rim glow) it adds the dark centre of the hybrid look:
 * inside the well the broad bright masses of the texture are dimmed while stars and threads stay. The texture is the
 * clean one of claude/scene-states (B9: the central ribbon is cut out of the picture itself), so both samples are plain:
 * no repair of the centre column in the shader, because B8 showed that such a repair stretches two texel columns into
 * a barcode (image-core-seam.test.ts guards it). All balance numbers come from scene-tuning.ts.
 */
export interface ImageCoreTuning {
  well: { radius: number; softness: number; depth: number; detailKeep: number; mip: number };
  /** Photo multiplier after tone shaping: SPHERE_BODY_GAIN x PHOTO_BRIGHTNESS. */
  bodyGain: number; shadowFloor: number; coreLift: number; clip: number; seamSoften: number;
}
export const IMAGE_CORE_TUNING: ImageCoreTuning = {
  well: CENTRE_WELL, bodyGain: SPHERE_BODY_GAIN * PHOTO_BRIGHTNESS, shadowFloor: SPHERE_SHADOW_FLOOR, coreLift: SPHERE_CORE_LIFT, clip: SPHERE_CLIP, seamSoften: SEAM_SOFTEN,
};

export function imageCoreFragment(tuning: ImageCoreTuning = IMAGE_CORE_TUNING): string {
  const { well } = tuning, edge0 = well.radius - well.softness / 2, edge1 = well.radius + well.softness / 2;
  return `varying vec2 vUv;uniform sampler2D uMap;uniform float uTime,uOpacity,uError;uniform vec4 uPattern;uniform vec2 uDirection,uVoice;
float crater(vec2 p,vec2 centre,float radius){float d=length(p-centre)/radius;float rim=smoothstep(.72,.94,d)*(1.-smoothstep(.98,1.12,d));return rim*.026-(1.-smoothstep(.1,.8,d))*.009;}
// B8: the texture is read at the pixel's own uv and nowhere else (no repair of the centre column: it made the barcode).
vec3 photo(vec2 uv){return texture2D(uMap,uv).rgb;}
// The same, at a fixed blur level (explicit LOD: the split between broad and fine must not depend on the screen size).
vec3 photoBroad(vec2 uv,float lod){return texture2DLodEXT(uMap,uv,lod).rgb;}
void main(){vec2 p=vUv-.5;float radius=length(p)*2.7;float twist=uPattern.y*(1.-smoothstep(.2,.8,radius))*.08*sin(uTime*3.927+radius*5.);mat2 rotation=mat2(cos(twist),-sin(twist),sin(twist),cos(twist));vec2 uv=.5+rotation*p;
vec3 c=photo(uv);vec3 broad=photoBroad(uv,${glslFloat(well.mip)});
float edgeRadius=length((vUv-.5)*2.)*1.35;float mask=1.-smoothstep(.90,1.17,edgeRadius);
float r=length(vUv-.5)*2.7;float inside=smoothstep(.08,.16,r)*(1.-smoothstep(.65,.75,r));
// Optional softening of the centre strip, off (SEAM_SOFTEN = 0): the clean texture has no strip to hide, and a blurred lane
// down the middle would only draw one. Limited to the inside of the sphere (fades out between r = .6 and .8).
c=mix(c,broad,(1.-smoothstep(.03,.075,abs(uv.x-.5)))*(1.-smoothstep(.6,.8,r))*${glslFloat(tuning.seamSoften)});
// The dark centre: dim the broad masses, keep the fine detail.
float outer=smoothstep(${glslFloat(edge0)},${glslFloat(edge1)},r);float well=mix(${glslFloat(well.depth)},1.,outer);
c=max(broad*well+(c-broad)*mix(well,1.,${glslFloat(well.detailKeep)}),vec3(0.));
float shadow=mix(${glslFloat(tuning.shadowFloor)},1.,smoothstep(.025,.28,luminance(c)));c*=${glslFloat(tuning.bodyGain)};c*=mix(1.,shadow,inside);c+=vec3(.55,.85,1.)*${glslFloat(tuning.coreLift)}*(1.-smoothstep(.05,.42,r));
float sweep=fract(uTime/10.)*3.-.5;float light=.08*exp(-pow((vUv.x+vUv.y-sweep)*9.,2.));
float wave=pow(.5+.5*cos(radius*24.-sign(uPattern.x)*uTime*6.),12.)*abs(uPattern.x);
vec2 moon=p*2.7;float disk=1.-smoothstep(.88,1.,radius);float sea=smoothstep(.5,.85,sin(moon.x*4.+moon.y*1.3)*cos(moon.y*3.-moon.x));
float terrain=crater(moon,vec2(-.35,.22),.17)+crater(moon,vec2(.42,-.18),.13)+crater(moon,vec2(-.17,-.5),.11)+crater(moon,vec2(.22,.48),.09)+crater(moon,vec2(.64,.26),.07)+crater(moon,vec2(-.6,-.16),.08);
float dark=1.-smoothstep(.02,.16,luminance(c));vec3 terrainColour=c*(1.-sea*.12)+vec3(.12,.34,.65)*max(0.,.007+terrain*4.);c=mix(c,terrainColour,.16*disk*dark);
c*=1.+wave*.9+uPattern.y*.15*sin(uTime*7.-radius*8.);c*=mix(vec3(1.),vec3(.78,.96,1.12),uVoice.x)*(1.+uVoice.y*.16);
// «Ждёт да» — тёплое золото изнутри (сильнее к центру, медленный пульс ~4 с), а не кольцо по краю.
float side=max(0.,dot(normalize(p+vec2(.0001)),uDirection));float inner=1.-smoothstep(.12,.82,radius);
float gold=uPattern.z*side*.45+uPattern.w*inner*(.22+.16*sin(uTime*1.6));
c=mix(c,c*vec3(1.55,1.04,.42),gold);c+=vec3(.8,.56,.2)*uPattern.w*inner*inner*(.2+.12*sin(uTime*1.6));c=mix(c,luminance(c)*vec3(.7,.77,.88),uError*.6);
// Vabes champagne remap preserves luminance and leaves zero-light pixels black.
c*=mix(.04,1.,smoothstep(.30,.62,r));
vec3 champagne=vec3(1.28,.86,.38);c=luminance(c)*champagne/luminance(champagne);
c=min(c*(1.+light),vec3(${glslFloat(tuning.clip)}));gl_FragColor=vec4(c*mask*uOpacity,mask*uOpacity);}`;
}
