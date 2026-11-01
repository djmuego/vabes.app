import { CORE_RADIUS, WAVE_RIBBON_ID } from './core-paths';
import { glslFloat, RIBBON_CENTRE_FADE, RIBBON_GAIN } from './scene-tuning';
// Projected distance accounts for the shared tilt/scale; only image threads dim inside .6R.
// B9 wave ribbons (orbit ids from WAVE_RIBBON_ID): each drifts at its own speed so the set keeps
// re-forming; thinking swirls them inward, Luna's voice swells them.
const WAVE = glslFloat(WAVE_RIBBON_ID - .5);
export const ribbonVertex = `attribute float aOrbit; varying vec2 vUv; varying float vLight,vOrbit,vRadius; uniform float uTime,uTravel,uOuter,uHybrid,uInput,uOutput,uProcessing;
void main(){vUv=uv;vOrbit=aOrbit;vec3 p=position;float w=step(${WAVE},aOrbit);float angle=aOrbit<48.?uTime*(.012+mod(aOrbit,5.)*.003):.07*sin(uTime*.045+mod(aOrbit,3.));
if(uHybrid>.5){float travel=mix(uOuter,uTravel,1.-smoothstep(.45,.95,length(p)));angle=travel*6.2831853/(aOrbit<48.?50.:144.)*(aOrbit<2.?-1.:1.)*(1.+w*.14*(aOrbit-${glslFloat(WAVE_RIBBON_ID + 1.5)}));if(aOrbit>=60.)angle-=.3;
vec3 axis=vec3(.292372,.956305,0.);p=p*cos(angle)+cross(axis,p)*sin(angle)+axis*dot(axis,p)*(1.-cos(angle));}
else{mat2 r=mat2(cos(angle),-sin(angle),sin(angle),cos(angle));p.xy=r*p.xy;}
float swirl=w*uProcessing*(1.-clamp(length(p.xy)/.9,0.,1.))*(1.2+.5*sin(uTime*1.63+aOrbit));p.xy=mat2(cos(swirl),-sin(swirl),sin(swirl),cos(swirl))*p.xy;
p*=1.-uProcessing*(.06+.14*w)+uInput*.025*sin(p.y*5.+uTime)+uOutput*(.02*sin(length(p)*9.-uTime*3.)+.05*w);
vec3 depth=mat3(modelViewMatrix)*p;vRadius=length(depth.xy)/(length(modelViewMatrix[0].xyz)*${glslFloat(CORE_RADIUS)});vLight=.035+.965*pow(clamp((depth.z+1.1)/2.2,0.,1.),2.);gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}`;
// Wave ribbons: breathe on the 9 s rest cycle, light flows along them, the centre stays dark.
export const ribbonFragment = `varying vec2 vUv;varying float vLight,vOrbit,vRadius;uniform float uOpacity,uHybrid,uTime,uInput,uOutput;
void main(){if(uHybrid>.5){float d=abs(vUv.x-.5);vec3 c=mix(vec3(2.2,2.02,1.66),vec3(1.5,1.16,.62),smoothstep(0.,.5,d));float a=exp(-d*d*18.)*vLight*uOpacity*.24*mix(.4,1.,smoothstep(.55,.65,vRadius));
if(vOrbit>${WAVE})a=exp(-d*d*8.)*vLight*uOpacity*${glslFloat(RIBBON_GAIN.wave)}*smoothstep(${glslFloat(RIBBON_CENTRE_FADE.from)},${glslFloat(RIBBON_CENTRE_FADE.to)},vRadius)*(.72+.28*sin(uTime*.698+vOrbit*1.7))*(.55+.45*sin(vUv.y*12.566-uTime*.4+vOrbit))*(1.+uInput*.8+uOutput*1.6);
float endFade=smoothstep(0.,.06,vUv.y)*(1.-smoothstep(.94,1.,vUv.y));gl_FragColor=vec4(c,a*endFade*smoothstep(.30,.65,vRadius));return;}float distanceToEdge=abs(abs(vUv.x-.5)-.5);float aa=max(fwidth(vUv.x),.025);
float edge=1.-smoothstep(aa*.2,aa*1.25,distanceToEdge);
float inside=smoothstep(-.04,.04,vUv.x)*(1.-smoothstep(.96,1.04,vUv.x));
float striation=pow(.5+.5*sin(vUv.x*105.+sin(vUv.y*20.)),10.);
float primary=step(47.5,vOrbit)*step(vOrbit,51.5);
float energy=mix(vOrbit>47.5?.42:.24,2.2,primary);
float ends=vOrbit>=48.&&vOrbit<50.?smoothstep(0.,.09,vUv.y)*(1.-smoothstep(.91,1.,vUv.y)):1.;
float along=.3+.9*pow(.5+.5*sin(vUv.y*18.8496+vOrbit*1.7),3.);
vec3 body=vec3(1.2,.94,.56)*mix(.025,.12+striation*.06,primary)*inside;
vec3 rim=mix(vec3(1.4,1.04,.48),vec3(2.5,2.14,1.65),primary)*edge*.85;
vec3 halo=vec3(1.1,.68,.21)*exp(-distanceToEdge*distanceToEdge*9.)*.15;
gl_FragColor=vec4((body+rim+halo)*vLight*energy*along,uOpacity*ends);}`;
// Only the illuminated edges enter bloom; dim back faces never create a fog layer.
export const ribbonEmission = `varying vec2 vUv;varying float vLight,vOrbit,vRadius;uniform float uOpacity,uHybrid,uOutput;
void main(){if(uHybrid>.5){float d=abs(vUv.x-.5);float a=exp(-d*d*40.)*vLight*uOpacity*.12*mix(.4,1.,smoothstep(.55,.65,vRadius));if(vOrbit>${WAVE})a*=${glslFloat(RIBBON_GAIN.waveGlow)}*smoothstep(${glslFloat(RIBBON_CENTRE_FADE.from)},${glslFloat(RIBBON_CENTRE_FADE.to)},vRadius)*(1.+uOutput*1.6);float endFade=smoothstep(0.,.06,vUv.y)*(1.-smoothstep(.94,1.,vUv.y));gl_FragColor=vec4(2.,1.57,.91,a*endFade*smoothstep(.30,.65,vRadius));return;}float d=abs(abs(vUv.x-.5)-.5);float aa=max(fwidth(vUv.x),.025);
float edge=1.-smoothstep(aa*.2,aa*1.5,d);float front=pow(vLight,2.);
float primary=step(47.5,vOrbit)*step(vOrbit,51.5);
float energy=mix(vOrbit>47.5?.2:.035,2.,primary);
float ends=vOrbit>=48.&&vOrbit<50.?smoothstep(0.,.09,vUv.y)*(1.-smoothstep(.91,1.,vUv.y)):1.;
float along=pow(.5+.5*sin(vUv.y*18.8496+vOrbit*1.7),2.);
gl_FragColor=vec4(mix(vec3(1.5,1.04,.4),vec3(2.5,1.97,1.16),primary)*edge*front*energy*(.4+along)*.6,uOpacity*ends);}`;
