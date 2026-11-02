import { Component, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { ACESFilmicToneMapping, OrthographicCamera, Vector2, Vector3 } from 'three';
import { CORE_RADIUS } from './core-paths';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { SceneCore } from './SceneCore';
import { LinkLayer, type LinkLabel } from './LinkLayer';
import { SPHERE_SCALE, sphereVariant, type SphereVariant } from './sphere-variant';
import { Atmosphere } from './Atmosphere';
import { type SceneEffect, type SceneView } from './scene-state';
import { startFrameDriver } from './frame-driver';
import { effectiveLow, QualityGuard, scenePixelRatio } from './quality-policy';
import { sceneAllocation } from './resource-metrics';
import { COMPACT_CENTRE_Y, compactPixelRatio, compactZoom, type CompactScene } from './compact';

const COMPACT_FALLBACK = { display: 'grid', placeItems: 'center', width: '100%', height: '100%', color: '#9edcf2', fontSize: 28 } as const;
class GraphicsBoundary extends Component<{ children: ReactNode; compact?: boolean; fallback?: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  render() {
    if (this.state.failed && this.props.compact) return this.props.fallback ?? <div role="status" style={COMPACT_FALLBACK}>◌</div>;
    return this.state.failed
      ? this.props.fallback ?? <div role="status" className="scene-fallback">◌<span>Визуализация недоступна. Статусы и управление доступны ниже.</span></div>
      : this.props.children;
  }
}
interface RenderPolicyProps {
  low: boolean; reduced: boolean; view: SceneView; effects: readonly SceneEffect[];
  active: boolean; floorY: number; layoutKey: readonly LinkLabel[]; onDegrade: () => void; compact?: CompactScene; fallback?: ReactNode;
}
function RenderPolicy({ low, reduced, view, effects, active, floorY, layoutKey, onDegrade, compact }: RenderPolicyProps) {
  const { gl, scene, camera, size, advance, setDpr } = useThree();
  const elapsed = useRef(0), frames = useRef(0), metricsKey = useRef('');
  const quality = useRef(new QualityGuard());
  useEffect(() => {
    gl.domElement.dataset.sceneState = JSON.stringify({ mode: view.mode, micOn: view.micOn, inputLevel: view.inputLevel, outputLevel: view.outputLevel, privacy: view.privacy });
  }, [gl, view]);
  // Compact mode (widget) draws the sphere through tone mapping only: no bloom target, no mix pass.
  const bloom = useMemo(() => {
    if (compact) return null;
    const result = new EffectComposer(gl);
    result.renderToScreen = false;
    result.addPass(new RenderPass(scene, camera));
    result.addPass(new UnrealBloomPass(new Vector2(700, 450), 1.65, .6, .12));
    return result;
  }, [gl, scene, camera, compact]);
  const composer = useMemo(() => {
    const result = new EffectComposer(gl);
    result.addPass(new RenderPass(scene, camera));
    if (!bloom) { result.addPass(new OutputPass()); return result; }
    const mix = new ShaderPass({
      uniforms: { tDiffuse: { value: null }, glow: { value: bloom.renderTarget2.texture } },
      vertexShader: 'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: 'uniform sampler2D tDiffuse,glow;varying vec2 vUv;void main(){vec3 light=texture2D(glow,vUv).rgb;light*=smoothstep(.01,.1,max(light.r,max(light.g,light.b)));gl_FragColor=vec4(texture2D(tDiffuse,vUv).rgb+light,1.);}',
    });
    result.addPass(mix);
    result.addPass(new OutputPass());
    return result;
  }, [gl, scene, camera, bloom]);
  useEffect(() => () => { for (const pass of composer.passes) pass.dispose(); composer.dispose(); }, [composer]);
  useEffect(() => () => { if (!bloom) return; for (const pass of bloom.passes) pass.dispose(); bloom.dispose(); }, [bloom]);
  useEffect(() => {
    (camera as OrthographicCamera).zoom = compact ? compactZoom(compact.sphere) : Math.min(size.height / 5.4, size.width / 3.8);
    camera.updateProjectionMatrix();
    const project = (x: number, y: number) => new Vector3(x, y, 0).project(camera);
    const centre = project(0, .6), radius = CORE_RADIUS * SPHERE_SCALE;
    gl.domElement.dataset.projection = JSON.stringify({ radiusX: Math.abs(project(radius, .6).x - centre.x) * size.width / 2, radiusY: Math.abs(project(0, .6 + radius).y - centre.y) * size.height / 2, floorTop: (1 - project(0, floorY + .27).y) * size.height / 2, floorBottom: (1 - project(0, floorY - .27).y) * size.height / 2 });
    const dpr = compact ? compactPixelRatio(window.devicePixelRatio) : scenePixelRatio(size.width, size.height, window.devicePixelRatio, low);
    setDpr(dpr);
    composer.setPixelRatio(dpr); composer.setSize(size.width, size.height);
    if (bloom) { bloom.setPixelRatio(dpr * .5); bloom.setSize(size.width, size.height); }
    metricsKey.current = '';
    gl.domElement.dataset.quality = low ? 'low' : 'normal';
    gl.domElement.dataset.dpr = String(dpr);
  }, [camera, size, composer, bloom, low, setDpr, gl, floorY, compact]);
  useFrame(() => {
    if (bloom) {
      const mask = camera.layers.mask;
      camera.layers.set(1); bloom.render(); camera.layers.mask = mask;
    }
    composer.render();
    if (frames.current === 0) {
      gl.domElement.dataset.firstFrameMs = String(performance.now());
      performance.mark('luna.scene.first-frame');
    }
    gl.domElement.dataset.frames = String(++frames.current);
    if (!bloom) return;
    const resources = { geometries: gl.info.memory.geometries, textures: gl.info.memory.textures, programs: gl.info.programs?.length ?? 0 };
    const key = JSON.stringify(resources);
    if (metricsKey.current !== key) {
      metricsKey.current = key;
      const pass = bloom.passes.find(item => item instanceof UnrealBloomPass) as UnrealBloomPass;
      const allocation = sceneAllocation(scene, [composer.renderTarget1, composer.renderTarget2, bloom.renderTarget1, bloom.renderTarget2, pass.renderTargetBright, ...pass.renderTargetsHorizontal, ...pass.renderTargetsVertical], gl.domElement.width, gl.domElement.height);
      gl.domElement.dataset.resources = JSON.stringify({ ...resources, ...allocation });
      if (!low && allocation.estimatedEngineBytes > 120 * 1024 * 1024) { gl.domElement.dataset.autoLowCause = 'allocation'; onDegrade(); }
    }
    // Only a focused window runs at full rate; an unfocused one is capped at 30 fps on purpose, which must not read as «slow».
    if (!low && !reduced && active && document.hasFocus() && quality.current.frame(performance.now())) {
      gl.domElement.dataset.autoLowCause = 'fps';
      gl.domElement.dataset.autoLowAtMs = String(performance.now());
      onDegrade();
    }
  }, 1);
  useEffect(() => {
    quality.current.reset(performance.now());
    if (!low) gl.domElement.dataset.qualityWindowStartMs = String(performance.now());
  }, [active, low, reduced, size.width, size.height, gl]);
  useEffect(() => {
    return startFrameDriver({
      // Review H2: a visible window without focus keeps drawing (the owner talks to Luna while working elsewhere);
      // only a hidden one stops. Without focus the rate drops to 30 fps (see the policy below).
      now: () => performance.now(), visible: () => active && !document.hidden, active: () => active,
      request: callback => requestAnimationFrame(callback), cancel: handle => cancelAnimationFrame(handle),
      subscribe: callback => {
        const sync = () => { quality.current.reset(performance.now()); if (!low) gl.domElement.dataset.qualityWindowStartMs = String(performance.now()); callback(); };
        document.addEventListener('visibilitychange', sync); window.addEventListener('focus', sync); window.addEventListener('blur', sync);
        gl.domElement.addEventListener('luna-scene-ready', sync);
        return () => { document.removeEventListener('visibilitychange', sync); window.removeEventListener('focus', sync); window.removeEventListener('blur', sync); gl.domElement.removeEventListener('luna-scene-ready', sync); };
      },
    }, { get low() { return effectiveLow(low, compact !== undefined, document.hasFocus()); }, reduced }, delta => { elapsed.current += delta; advance(elapsed.current / 1000); });
  }, [advance, low, reduced, view, effects, size, active, layoutKey, compact]);
  return null;
}
interface SceneStageProps {
  view: SceneView; effects?: readonly SceneEffect[]; low?: boolean; reduced?: boolean;
  linksVisible?: boolean; active?: boolean; floorY?: number; fixture?: boolean;
  /** Desktop widget: the same sphere, small, ≤30 FPS, no bloom / atmosphere / links, transparent background. */
  compact?: CompactScene; fallback?: ReactNode; variant?: SphereVariant;
}
export function SceneStage({ view, effects = [], low = false, reduced = false, linksVisible = true, active = true, floorY = -1.75, fixture = false, compact, fallback, variant: variantOverride }: SceneStageProps) {
  const variant = variantOverride ?? sphereVariant(location.search);
  const [labels, setLabels] = useState<LinkLabel[]>([]);
  const [lost, setLost] = useState(false), [autoLow, setAutoLow] = useState(false);
  const degrade = useCallback(() => setAutoLow(true), []), qualityLow = low || autoLow || compact !== undefined;
  return <GraphicsBoundary compact={compact !== undefined} fallback={fallback}>{lost
    ? fallback ?? <div className="scene-fallback" role="status">◌ Контекст графики потерян. Управление доступно.</div>
    : <><Canvas orthographic camera={{ position: [0, compact ? COMPACT_CENTRE_Y : 0, 8], near: .1, far: 30, zoom: compact ? compactZoom(compact.sphere) : 160 }} frameloop="never" dpr={compact ? [1, 2] : qualityLow ? 1 : [1, 1.5]}
      gl={{ antialias: false, alpha: true, powerPreference: 'low-power' }}
      onCreated={({ gl }) => {
        gl.domElement.dataset.sphereVariant = variant;
        gl.toneMapping = ACESFilmicToneMapping; gl.toneMappingExposure = 1.1;
        if (compact) gl.setClearColor(0x000000, 0);
        gl.domElement.addEventListener('webglcontextlost', event => { event.preventDefault(); setLost(true); }, { once: true });
      }} fallback={fallback ?? <div className="scene-fallback">◌ Графика недоступна</div>}>
      <SceneCore view={view} low={qualityLow} reduced={reduced} variant={variant} active={active && !compact} diagnostics={!compact && (import.meta.env.DEV || fixture)} />
      {!compact && <color attach="background" args={['#05060A']} />}
      {!compact && <LinkLayer view={view} effects={effects} reduced={reduced} enabled={linksVisible && active} onLabels={setLabels} />}
      {!compact && <Atmosphere image={variant === 'image'} low={qualityLow} reduced={reduced} view={view} floorY={floorY} />}
      <RenderPolicy low={qualityLow} reduced={reduced} view={view} effects={effects} active={active} floorY={floorY} layoutKey={labels} onDegrade={degrade} compact={compact} />
    </Canvas>{!compact && <div style={{ position: 'absolute', inset: 0, pointerEvents: 'none' }}>{linksVisible && active && labels.map(label => <span key={label.id} data-link-label={label.id} style={{ position: 'absolute', left: label.x, top: label.y, transform: 'translate(-50%,-50%)', color: '#F5C46B', background: '#09121cec', border: '1px solid #F5C46B88', borderRadius: 12, padding: '4px 9px', fontSize: 10, whiteSpace: 'nowrap' }}>{label.text}</span>)}</div>}</>}
  </GraphicsBoundary>;
}
