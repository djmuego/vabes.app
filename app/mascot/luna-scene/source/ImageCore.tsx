import { useEffect, useRef, type RefObject } from 'react';
import { useFrame, useLoader, useThree } from '@react-three/fiber';
import { AddEquation, CustomBlending, Mesh, OneFactor, OneMinusSrcColorFactor, ShaderMaterial, SRGBColorSpace, TextureLoader, Vector2, Vector4 } from 'three';
import sphereUrl from './assets/core-reference-direct.webp';
import type { HybridMotion } from './hybrid-motion';
import { CORE_RADIUS } from './core-paths';
import { IMAGE_CORE_VERTEX, imageCoreFragment } from './image-core-shader';

const FRAGMENT = imageCoreFragment();

/** Pointwise shadow contrast preserves the original thin contours; never sharpen neighboring texels. */
export function ImageCore({ motion, direction }: { motion: RefObject<HybridMotion>; direction?: RefObject<readonly number[]> }) {
  const texture = useLoader(TextureLoader, sphereUrl), material = useRef<ShaderMaterial>(null), mesh = useRef<Mesh>(null);
  const canvas = useThree(state => state.gl.domElement);
  texture.colorSpace = SRGBColorSpace;
  // A frozen first frame can precede texture loading; the driver owns visibility and motion policy.
  useEffect(() => { let mounted = true; queueMicrotask(() => { if (mounted) canvas.dispatchEvent(new Event('luna-scene-ready')); }); return () => { mounted = false; }; }, [canvas, texture]);
  // useLoader owns this shared asset; a component cleanup must not invalidate it during StrictMode replay.
  useFrame(() => {
    if (material.current) {
      material.current.uniforms.uTime.value = motion.current.time;
      const m = motion.current;
      // The photo is never switched off by a state: presence/mute come from the one state machine, eased, and only
      // privacy and error / unavailable lower them (never below half — scene-tuning.ts MUTED_LOOK).
      material.current.uniforms.uOpacity.value = m.presence;
      material.current.uniforms.uPattern.value.set(m.wave, m.thinking, m.working, m.waiting);
      material.current.uniforms.uError.value = Math.max(m.error, m.mute);
      material.current.uniforms.uVoice.value.set(m.listening, m.speaking);
      const [x, y] = direction?.current ?? [0, 0], a = m.angle;
      material.current.uniforms.uDirection.value.set(x * Math.cos(a) + y * Math.sin(a), -x * Math.sin(a) + y * Math.cos(a));
    }
    if (mesh.current) mesh.current.rotation.z = motion.current.angle;
  });
  return <mesh ref={mesh} position={[0, 0, -.1]} renderOrder={-1}>
    <planeGeometry args={[CORE_RADIUS * 2.7, CORE_RADIUS * 2.7]} />
    <shaderMaterial ref={material} uniforms={{ uMap: { value: texture }, uTime: { value: 0 }, uOpacity: { value: 1 }, uPattern: { value: new Vector4() }, uDirection: { value: new Vector2() }, uVoice: { value: new Vector2() }, uError: { value: 0 } }}
      vertexShader={IMAGE_CORE_VERTEX} fragmentShader={FRAGMENT}
      blending={CustomBlending} blendEquation={AddEquation} blendSrc={OneFactor} blendDst={OneMinusSrcColorFactor}
      transparent depthWrite={false} depthTest={false} toneMapped={false} />
  </mesh>;
}
