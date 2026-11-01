import { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { AdditiveBlending, DoubleSide, Group, LineBasicMaterial, Mesh, MeshBasicMaterial, PointsMaterial, ShaderMaterial } from 'three';
import { coreGeometry } from './filaments';
import { SPHERE_SCALE, type SphereVariant } from './sphere-variant';
import { ImageCore } from './ImageCore';
import { advanceHybrid, createHybridMotion } from './hybrid-motion';
import type { SceneView } from './scene-state';
import { subscribeScenePointer } from './scene-pointer';
import { ribbonEmission, ribbonFragment, ribbonVertex } from './ribbon-shaders';
import { NODE_OPACITY, RIBBON_GAIN } from './scene-tuning';

const pointVertex = `attribute float aSize;varying vec3 vColor;varying float vStar,vDepth,vCoreRadius;uniform float uDpr,uTime,uTravel,uHybrid,uProcessing;
void main(){vColor=color;vStar=step(15.,aSize);vec3 p=position;p*=1.-uProcessing*.4*(.5+.3*sin(uTime*3.92699)+.2*sin(uTime*1.63));if(uHybrid>.5&&color.r>color.b){float a=uTravel*6.2831853/85.;p.xz=mat2(cos(a),-sin(a),sin(a),cos(a))*p.xz;}vec3 depth=mat3(modelViewMatrix)*p;vCoreRadius=length(p.xy);float seed=dot(position,vec3(13.7,29.3,7.1));float twinkle=.85+.15*pow(.5+.5*sin(uTime*.35+seed),12.);vDepth=(.18+.82*pow(clamp((depth.z+1.1)/2.2,0.,1.),2.))*twinkle;gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);gl_PointSize=aSize*uDpr;}`;
const pointFragment = `varying vec3 vColor;varying float vStar,vDepth,vCoreRadius;uniform float uOpacity;
void main(){vec2 p=gl_PointCoord-.5;float r=length(p);float glow=exp(-r*r*100.);float cross=.9*(exp(-abs(p.x)*140.-abs(p.y)*6.)+exp(-abs(p.y)*140.-abs(p.x)*6.));
float warm=step(vColor.b,vColor.r);vec3 tint=mix(vec3(.45,.85,1.4),vColor,warm);
vec3 c=mix(tint*mix(.4,1.7,vStar),mix(vec3(3.),vColor*.9,warm),exp(-r*r*1800.));float y=dot(c,vec3(.2126,.7152,.0722));gl_FragColor=vec4(y*vec3(1.28,.86,.38),(glow+vStar*cross)*vDepth*uOpacity*mix(.12,1.,smoothstep(.30,.62,vCoreRadius)));}`;
const centreFragment = `varying vec2 vUv;uniform float uOpacity;
void main(){vec2 p=vUv-.5;float r=length(p);float halo=.16*exp(-r*18.);float centre=exp(-r*r*2000.);float cross=1.2*exp(-abs(p.x)*240.-abs(p.y)*13.)+.2*exp(-abs(p.y)*260.-abs(p.x)*38.);gl_FragColor=vec4(mix(vec3(.06,.5,1.6),vec3(6.),exp(-r*45.)),(halo+centre+cross)*uOpacity);}`;
const planeVertex = `varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`;
export function SceneCore({ view, low, reduced, variant = 'image', active = true, diagnostics = import.meta.env.DEV }: { view: SceneView; low: boolean; reduced: boolean; variant?: SphereVariant; active?: boolean; diagnostics?: boolean }) {
  const { gl, viewport: { dpr } } = useThree();
  const hybrid = variant === 'image', motion = useRef(createHybridMotion()), pointer = useRef([0, 0]), direction = useRef([0, 0]);
  useEffect(() => subscribeScenePointer(gl.domElement, pointer, active && hybrid && view.online && view.micOn && !view.privacy && !reduced), [gl, active, hybrid, view.online, view.micOn, view.privacy, reduced]);
  useEffect(() => {
    const select = (anchors: { id: string; x: number; y: number }[]) => {
      const task = view.links.find(link => link.status === 'awaiting_confirmation') ?? view.links.find(link => link.flow);
      const anchor = anchors.find(anchor => anchor.id === `executor:${task?.executor}`), x = anchor?.x ?? 0, y = anchor ? anchor.y - .6 : 0, length = Math.hypot(x, y) || 1;
      direction.current = [x / length, y / length];
    };
    const changed = (event: Event) => select((event as CustomEvent).detail);
    select(JSON.parse(gl.domElement.dataset.linkAnchors ?? '[]'));
    gl.domElement.addEventListener('luna-scene-anchors', changed);
    return () => gl.domElement.removeEventListener('luna-scene-anchors', changed);
  }, [gl, view]);
  // Ни «ждёт да», ни приват/выключенный микрофон не рисуют цветных колец (карта §21 п.3 —
  // владельцу они не нравятся): «ждёт да» — тёплое свечение изнутри сферы (ImageCore), приват — приглушение.
  const group = useRef<Group>(null), output = useRef<Group>(null), levels = useRef({ input: 0, output: 0, processing: 0, time: 0 });
  const filaments = useRef<LineBasicMaterial>(null), dust = useRef<PointsMaterial>(null);
  const geometry = useMemo(() => coreGeometry(low, variant === 'image'), [low, variant]);
  const material = useMemo(() => new ShaderMaterial({ vertexShader: ribbonVertex, fragmentShader: ribbonFragment, transparent: true, depthWrite: false, depthTest: false, side: DoubleSide, blending: AdditiveBlending,
    uniforms: { uTime: { value: 0 }, uTravel: { value: 0 }, uOuter: { value: 0 }, uHybrid: { value: 0 }, uInput: { value: 0 }, uOutput: { value: 0 }, uProcessing: { value: 0 }, uOpacity: { value: .7 } },
  }), []);
  const nodes = useMemo(() => new ShaderMaterial({ vertexShader: pointVertex, fragmentShader: pointFragment, vertexColors: true, transparent: true, depthWrite: false, blending: AdditiveBlending, uniforms: { uDpr: { value: dpr }, uTime: { value: 0 }, uTravel: { value: 0 }, uHybrid: { value: 0 }, uOpacity: { value: 1 }, uProcessing: { value: 0 } } }), [low, dpr]);
  const emission = useMemo(() => new ShaderMaterial({ vertexShader: ribbonVertex, fragmentShader: ribbonEmission, transparent: true, depthWrite: false, depthTest: false, side: DoubleSide, blending: AdditiveBlending, uniforms: material.uniforms }), [material]);
  const centre = useMemo(() => new ShaderMaterial({ vertexShader: planeVertex, fragmentShader: centreFragment, transparent: true, depthWrite: false, blending: AdditiveBlending, uniforms: { uOpacity: { value: .85 } } }), []);
  useEffect(() => () => { Object.values(geometry).forEach(item => item.dispose()); }, [geometry]);
  useEffect(() => () => { material.dispose(); emission.dispose(); centre.dispose(); }, [material, emission, centre]);
  useEffect(() => () => nodes.dispose(), [nodes]);
  useFrame((_, rawDelta) => {
    const delta = Math.min(.05, Math.max(0, rawDelta)), state = levels.current;
    advanceHybrid(motion.current, delta, view, reduced, pointer.current);
    const m = motion.current;
    gl.domElement.dataset.palette = 'champagne';
    gl.domElement.dataset.ambientTime = m.time.toFixed(2);
    gl.domElement.dataset.ambientAngle = m.angle.toFixed(3);
    state.time = m.time;
    // One source of truth — the scene state machine. Every layer is scaled by the same eased presence: only privacy
    // and error / unavailable lower it, and never below half (scene-tuning.ts MUTED_LOOK) — no state turns the
    // sphere into a bare wireframe.
    const presence = m.presence;
    state.input = m.input; state.output = m.output; state.processing = m.thinking;
    material.uniforms.uTime.value = state.time; material.uniforms.uInput.value = state.input;
    nodes.uniforms.uTime.value = state.time;
    nodes.uniforms.uProcessing.value = state.processing;
    material.uniforms.uHybrid.value = nodes.uniforms.uHybrid.value = +hybrid;
    material.uniforms.uTravel.value = nodes.uniforms.uTravel.value = m.travel;
    material.uniforms.uOuter.value = m.angle * 108 / (Math.PI * 2);
    nodes.uniforms.uOpacity.value = (hybrid ? NODE_OPACITY : 1) * presence;
    material.uniforms.uOutput.value = state.output; material.uniforms.uProcessing.value = state.processing;
    // Rest breathing — one cycle per 9 s (map §21: an even soft breath, 8–10 s).
    material.uniforms.uOpacity.value = .65 * (1 + (reduced ? 0 : .08 * Math.sin(state.time * Math.PI * 2 / 9))) * presence * (hybrid ? RIBBON_GAIN.hairline : 1);
    centre.uniforms.uOpacity.value = (hybrid ? .22 : .9) * (1 + m.output * .8 + m.thinking * .2 * Math.sin(m.time * 7)) * presence;
    if (filaments.current) filaments.current.opacity = .14 * presence;
    if (dust.current) dust.current.opacity = .4 * presence;
    if (output.current) {
      output.current.visible = m.listening + m.speaking > .01;
      output.current.children.forEach((child, index) => {
        const phase = reduced ? .3 + index * .35 : (m.time * .65 + index * .5) % 1;
        child.scale.setScalar(.3 + (m.listening > m.speaking ? 1 - phase : phase) * 1.75);
        const mat = (child as Mesh).material as MeshBasicMaterial;
        mat.opacity = reduced ? .18 : Math.sin(phase * Math.PI) * Math.abs(m.wave) * .32;
        mat.color.set(m.speaking > m.listening ? '#FFF0D0' : '#D9B573');
      });
    }
    if (group.current) {
      group.current.rotation.set(hybrid ? m.tiltX : 0, hybrid ? m.tiltY : .16 * Math.sin(state.time * .04), 0);
      group.current.scale.setScalar(SPHERE_SCALE * m.scale);
    }
    if (diagnostics) gl.domElement.dataset.motion = JSON.stringify(m);
  }, -1);
  return <group position={[0, .6, 0]}>
    <group ref={group}>
      {variant === 'image' && <ImageCore motion={motion} direction={direction} />}
      <mesh geometry={geometry.ribbons} material={material} />
      <mesh geometry={geometry.ribbons} material={emission} onUpdate={object => object.layers.set(1)} />
      <lineSegments geometry={geometry.filaments}><lineBasicMaterial ref={filaments} vertexColors transparent opacity={.14} blending={AdditiveBlending} depthWrite={false} /></lineSegments>
      <points geometry={geometry.nodes} material={nodes} onUpdate={object => object.layers.enable(1)} />
      <points geometry={geometry.dust}><pointsMaterial ref={dust} size={.006} color="#E7CCA0" transparent opacity={.4} blending={AdditiveBlending} depthWrite={false} /></points>
      <lineSegments geometry={geometry.network} visible={!hybrid}><lineBasicMaterial color="#E7CCA0" transparent opacity={.045} blending={AdditiveBlending} depthWrite={false} /></lineSegments>
    </group>
    <mesh position={[0, 0, 1.25]} material={centre} renderOrder={2} visible={!hybrid} onUpdate={object => object.layers.enable(1)}><planeGeometry args={[1.2, 1.2]} /></mesh>
    <mesh scale={[1 + view.inputLevel * .04, 1 + view.inputLevel * .04, 1]} visible={view.micOn && view.online}><ringGeometry args={[1.35, 1.355, 160]} /><meshBasicMaterial color="#E7CCA0" transparent opacity={.06} blending={AdditiveBlending} depthWrite={false} /></mesh>
    <group ref={output} visible={false}>{[0, 1].map(index => <mesh key={index}><ringGeometry args={[.7, .704, 100]} /><meshBasicMaterial color="#E7CCA0" transparent opacity={.35} blending={AdditiveBlending} depthWrite={false} /></mesh>)}</group>
  </group>;
}
