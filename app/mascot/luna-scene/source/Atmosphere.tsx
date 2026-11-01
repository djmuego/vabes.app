import { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { AdditiveBlending, BufferGeometry, Float32BufferAttribute, Group, ShaderMaterial } from 'three';
import { CORE_RADIUS } from './core-paths';
import { SPHERE_SCALE } from './sphere-variant';
import { atmosphereLight } from './atmosphere-light';
import { beamPower } from './hybrid-motion';
import { FLOOR_RIPPLE_POWER } from './scene-tuning';
import type { SceneView } from './scene-state';

const vertex = `varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`;
const starVertex = `attribute float aSize;varying float vSize;uniform float uDpr;void main(){vSize=aSize;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);gl_PointSize=aSize*uDpr;}`;
const starFragment = `varying float vSize;uniform float uPower;void main(){vec2 p=gl_PointCoord-.5;float r=length(p);float bright=step(4.,vSize);float cross=exp(-abs(p.x)*80.-abs(p.y)*7.)+exp(-abs(p.y)*80.-abs(p.x)*7.);gl_FragColor=vec4(mix(vec3(.15,.5,1.),vec3(1.5),exp(-r*r*100.)),(exp(-r*r*30.)*.55+bright*cross*.3)*uPower);}`;
const beamFragment = `varying vec2 vUv;uniform float uOnline,uTime,uCentre,uHeight;void main(){float x=abs(vUv.x-.5);float distance=abs(vUv.y-uCentre)*uHeight;float fade=(1.-smoothstep(.1,.35,distance))*exp(-distance*distance);float a=(exp(-x*x*155555.)*.6+exp(-x*112.5)*.16)*fade*uOnline*.5*(.97+.03*sin(uTime*1.1));gl_FragColor=vec4(mix(vec3(.2,.6,1.8),vec3(3.),exp(-x*x*200000.)),a);}`;
// The hybrid backdrop has no emissive pedestal inside .9R; proc keeps its existing light.
const nebulaFragment = `varying vec2 vUv;uniform float uPower,uRadius;void main(){float r=length((vUv-.5)*2.);float outside=uRadius>0.?smoothstep(.9,1.1,r*2.05/uRadius):1.;gl_FragColor=vec4(.08,.3,.7,exp(-r*r*3.)*(1.-smoothstep(.7,1.,r))*uPower*outside);}`;
const rippleFragment = `varying vec2 vUv;uniform float uTime,uPower;void main(){vec2 p=(vUv-.5)*2.;float r=length(p);float wave=.5+.5*cos(r*48.-uTime*.6);float rings=pow(wave,30.)*.35+pow(wave,8.)*.06;float fade=exp(-r*2.)*(1.-smoothstep(.8,1.,r));float centre=exp(-r*r*6000.);gl_FragColor=vec4(mix(vec3(.28,.65,1.),vec3(2.),centre),(rings*fade+exp(-r*r*60.)*.14+centre)*uPower);}`;
export function Atmosphere({ low, reduced, view, floorY = -1.75, image = true }: { low: boolean; reduced: boolean; view: SceneView; floorY?: number; image?: boolean }) {
  const { online, privacy } = view;
  const dpr = useThree(state => state.viewport.dpr);
  const stars = useRef<Group>(null), beamHeight = 2.1 - floorY;
  const light = atmosphereLight(online, privacy);
  const geometry = useMemo(() => {
    const p: number[] = [], lines: number[] = [], sizes: number[] = [];
    for (let i = 0; i < (low ? 500 : 1500); i++) { const x = Math.sin(i * 127.1 + 13) * 43758.5453, y = Math.sin(i * 311.7 + 7) * 19642.349; p.push((x - Math.floor(x) - .5) * 10, (y - Math.floor(y) - .5) * 6, -3 - (i % 5) * .2); sizes.push(i % 97 === 0 ? 8 : .7 + (i % 11) * .12); }
    // A quiet curved coordinate field, rather than a random polygon net.
    for (let i = -6; i <= 6; i++) for (let step = 0; step < 80; step++) for (const j of [step, step + 1]) {
      const x = (j / 80 - .5) * 10;
      lines.push(x, i * .48 + (x * x - 4) * i * .012, -3.2);
    }
    for (let i = -10; i <= 10; i++) for (let step = 0; step < 60; step++) for (const j of [step, step + 1]) {
      const y = (j / 60 - .5) * 6;
      lines.push(i * .48 * (1 + y * y * .012), y, -3.2);
    }
    return { stars: new BufferGeometry().setAttribute('position', new Float32BufferAttribute(p, 3)).setAttribute('aSize', new Float32BufferAttribute(sizes, 1)), lines: new BufferGeometry().setAttribute('position', new Float32BufferAttribute(lines, 3)) };
  }, [low]);
  const starMaterial = useMemo(() => new ShaderMaterial({ vertexShader: starVertex, fragmentShader: starFragment, transparent: true, depthWrite: false, blending: AdditiveBlending, uniforms: { uDpr: { value: dpr }, uPower: { value: 1 } } }), [low, dpr]);
  const beam = useMemo(() => new ShaderMaterial({ vertexShader: vertex, fragmentShader: beamFragment, transparent: true, depthWrite: false, blending: AdditiveBlending, uniforms: { uOnline: { value: 0 }, uTime: { value: 0 }, uCentre: { value: 0 }, uHeight: { value: 0 } } }), []);
  const nebula = useMemo(() => new ShaderMaterial({ vertexShader: vertex, fragmentShader: nebulaFragment, transparent: true, depthWrite: false, blending: AdditiveBlending, uniforms: { uPower: { value: .2 }, uRadius: { value: CORE_RADIUS * SPHERE_SCALE } } }), []);
  const ripple = useMemo(() => new ShaderMaterial({ vertexShader: vertex, fragmentShader: rippleFragment, transparent: true, depthWrite: false, blending: AdditiveBlending, uniforms: { uTime: { value: 0 }, uPower: { value: FLOOR_RIPPLE_POWER } } }), []);
  useEffect(() => () => { geometry.stars.dispose(); geometry.lines.dispose(); }, [geometry]);
  useEffect(() => () => { beam.dispose(); ripple.dispose(); nebula.dispose(); }, [beam, ripple, nebula]);
  useEffect(() => () => starMaterial.dispose(), [starMaterial]);
  useFrame((state, rawDelta) => {
    if (!reduced) ripple.uniforms.uTime.value += Math.min(.05, rawDelta);
    if (!reduced && !privacy && view.micOn) beam.uniforms.uTime.value += Math.min(.05, rawDelta);
    const power = beamPower(view), current = beam.uniforms.uOnline.value;
    beam.uniforms.uOnline.value = !power || reduced ? power : current + Math.max(-rawDelta / .4, Math.min(rawDelta / .4, power - current));
    beam.uniforms.uCentre.value = (.6 - floorY) / beamHeight;
    beam.uniforms.uHeight.value = beamHeight;
    nebula.uniforms.uPower.value = light.nebula;
    nebula.uniforms.uRadius.value = image ? CORE_RADIUS * SPHERE_SCALE : 0;
    starMaterial.uniforms.uPower.value = light.stars;
    state.gl.domElement.dataset.atmosphere = JSON.stringify(light);
    if (stars.current) { stars.current.position.x = reduced ? 0 : state.pointer.x * .025; stars.current.position.y = reduced ? 0 : state.pointer.y * .025; }
  });
  return <group>
    <group ref={stars}>
      <points geometry={geometry.stars} material={starMaterial} renderOrder={-4} />
      <lineSegments geometry={geometry.lines} renderOrder={-4}><lineBasicMaterial color="#4F8CAF" transparent opacity={.025} blending={AdditiveBlending} depthWrite={false} /></lineSegments>
    </group>
    <mesh position={[0, .6, -2.2]} material={nebula} renderOrder={-3}><planeGeometry args={[4.1, 4.1]} /></mesh>
    <mesh position={[0, (2.1 + floorY) / 2, -2]} material={beam} renderOrder={-2} onUpdate={object => object.layers.enable(1)}><planeGeometry args={[.35, beamHeight]} /></mesh>
    <mesh position={[0, floorY, -.5]} scale={[1.5, .27, 1]} material={ripple}><planeGeometry args={[2, 2]} /></mesh>
  </group>;
}
