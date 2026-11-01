import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { AdditiveBlending, BufferGeometry, Color, CubicBezierCurve3, DoubleSide, Float32BufferAttribute, Mesh, MeshBasicMaterial, ShaderMaterial, Vector3 } from 'three';
import type { SceneEffect, SceneView } from './scene-state';
import { cardEdge, linkActivity, linkControls, pulseAt, routeTask } from './link-anchors';
import { CORE_RADIUS } from './core-paths';
import { SPHERE_SCALE } from './sphere-variant';

interface Anchor { id: string; x: number; y: number; pixelX: number; pixelY: number }
export interface LinkLabel { id: string; x: number; y: number; text: string }
// B9 часть 6: a thin tapered curve that grows out of the rim and fades back into it (400 ms), a quiet
// shimmer while idle, and rare energy pulses toward the card while the node works.
const linkFragment = `varying vec2 vUv;uniform vec3 uColor;uniform float uEnergy,uReveal,uPulse,uTime;
void main(){float p=abs(vUv.x-.5);float core=1.-smoothstep(.07,.18,p);float halo=exp(-p*p*30.)*.3;
float reach=uReveal*1.08;float grow=1.-smoothstep(reach-.08,reach,vUv.y);float rim=smoothstep(0.,.12,vUv.y);
float pulse=uPulse<0.?0.:exp(-pow((vUv.y-uPulse)*14.,2.));float shimmer=.9+.1*sin(vUv.y*9.-uTime*.5);
gl_FragColor=vec4((vec3(1.6)*core*(.35+pulse)+uColor*(core*.6+halo))*uEnergy*shimmer*(1.+pulse*2.)*grow*rim,1.);}`;
function Connection({ anchor, view, effect, reduced, leaving = false, onGone }: { anchor: Anchor; view: SceneView; effect?: SceneEffect; reduced: boolean; leaving?: boolean; onGone?: (id: string) => void }) {
  const zoom = useThree(state => state.camera.zoom);
  const task = leaving ? undefined : routeTask(view.links, anchor.id);
  const activity = linkActivity(view.online, task?.status, !!effect);
  const dot = useRef<Mesh>(null), clock = useRef(0), impulse = useRef({ key: '', at: -9 }), gone = useRef(false);
  const curve = useMemo(() => {
    const [a, b, c, d] = linkControls({ x: 0, y: .6 }, CORE_RADIUS * SPHERE_SCALE * .97, { x: anchor.x, y: anchor.y });
    return new CubicBezierCurve3(...[a, b, c, d].map(point => new Vector3(point.x, point.y, .1)) as [Vector3, Vector3, Vector3, Vector3]);
  }, [anchor.x, anchor.y]);
  const target = useMemo(() => new Color(activity.gold ? '#F5C46B' : task?.status === 'failed' ? '#CA6D73' : '#7FD8FF'), [activity.gold, task?.status]);
  const geometry = useMemo(() => {
    const p: number[] = [], uv: number[] = [], indices: number[] = [];
    for (let step = 0; step <= 80; step++) {
      // Soft taper to both ends: 1 px at the rim and the connector, 4 px in the middle.
      const t = step / 80, point = curve.getPoint(t), tangent = curve.getTangent(t);
      const side = new Vector3(-tangent.y, tangent.x, 0).normalize().multiplyScalar((1 + 3 * Math.sin(Math.PI * t)) / zoom);
      for (const sign of [-1, 1]) { const edge = point.clone().addScaledVector(side, sign); p.push(edge.x, edge.y, edge.z); uv.push((sign + 1) / 2, t); }
      if (step < 80) { const a = step * 2; indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    }
    const result = new BufferGeometry().setAttribute('position', new Float32BufferAttribute(p, 3)).setAttribute('uv', new Float32BufferAttribute(uv, 2));
    result.setIndex(indices); return result;
  }, [curve, zoom]);
  const material = useMemo(() => new ShaderMaterial({ transparent: true, depthWrite: false, depthTest: false, side: DoubleSide, blending: AdditiveBlending,
    uniforms: { uColor: { value: target.clone() }, uEnergy: { value: view.online ? activity.gold ? 1 : .3 : .08 }, uReveal: { value: reduced || leaving ? 1 : 0 }, uPulse: { value: -1 }, uTime: { value: 0 } },
    vertexShader: 'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: linkFragment,
  // created once per link: colour, energy and reveal ease in useFrame instead of a new material per change
  }), []);
  useEffect(() => () => material.dispose(), [material]);
  useEffect(() => () => geometry.dispose(), [geometry]);
  useFrame((_, delta) => {
    const d = Math.min(delta, .05), u = material.uniforms, ease = reduced ? 1 : Math.min(1, d * 7.5);
    clock.current += d; u.uTime.value = clock.current;
    // Inactive — dim and almost still; working or waiting for «да» — full gold.
    u.uEnergy.value += ((view.online ? activity.gold ? 1 : .3 : .08) - u.uEnergy.value) * ease;
    (u.uColor.value as Color).lerp(target, ease);
    u.uReveal.value = reduced ? (leaving ? 0 : 1) : Math.max(0, Math.min(1, u.uReveal.value + (leaving ? -d : d) / .4));
    if (leaving && u.uReveal.value === 0 && !gone.current) { gone.current = true; onGone?.(anchor.id); }
    if (effect && effect.key !== impulse.current.key) impulse.current = { key: effect.key, at: clock.current };
    const run = (clock.current - impulse.current.at) / 1.1;
    u.uPulse.value = reduced || !activity.packet ? -1 : run < 1 ? (effect?.kind === 'result' ? 1 - run : run) : activity.active ? pulseAt(clock.current) : -1;
    if (dot.current) {
      dot.current.scale.setScalar(2.6 / zoom);
      const shown = Math.max(0, u.uReveal.value * 1.08 - 1) / .08;
      (dot.current.material as MeshBasicMaterial).color.copy(u.uColor.value as Color).multiplyScalar(Math.min(1, shown) * (.5 + .5 * u.uEnergy.value));
    }
  });
  // The connector: one small soft dot on the card edge, lit only once the line has reached it.
  return <group>
    <mesh geometry={geometry} material={material} />
    <mesh ref={dot} position={curve.getPoint(1)} onUpdate={object => object.layers.enable(1)}><circleGeometry args={[1, 20]} /><meshBasicMaterial color="#000000" toneMapped={false} blending={AdditiveBlending} depthWrite={false} /></mesh>
  </group>;
}
export function LinkLayer({ view, effects, reduced, enabled = true, onLabels }: { view: SceneView; effects: readonly SceneEffect[]; reduced: boolean; enabled?: boolean; onLabels?: (labels: LinkLabel[]) => void }) {
  const { gl, camera, size } = useThree();
  const [anchors, setAnchors] = useState<Anchor[]>([]);
  // A node switched off keeps its line for the 400 ms fade; the line reports back when it is dark.
  const [leaving, setLeaving] = useState<Anchor[]>([]), shown = useRef<Anchor[]>([]);
  useEffect(() => {
    const gone = shown.current.filter(old => !anchors.some(next => next.id === old.id));
    shown.current = anchors;
    setLeaving(list => [...list.filter(item => !anchors.some(next => next.id === item.id) && !gone.some(next => next.id === item.id)), ...gone]);
  }, [anchors]);
  const drop = useCallback((id: string) => setLeaving(list => list.filter(item => item.id !== id)), []);
  useEffect(() => {
    if (!enabled) { setAnchors([]); return; }
    const root = gl.domElement.closest('[data-screen-content]') ?? document.querySelector('.scene-lab');
    if (!root) return;
    let frame = 0;
    const measure = () => {
      const canvas = gl.domElement.getBoundingClientRect(), centre = new Vector3(0, .6, 0).project(camera);
      const origin = { x: canvas.left + (centre.x + 1) * canvas.width / 2, y: canvas.top + (1 - centre.y) * canvas.height / 2 };
      const result: Anchor[] = [];
      for (const element of root.querySelectorAll<HTMLElement>('[data-scene-anchor]')) {
        const rect = element.getBoundingClientRect();
        if (!rect.width || !rect.height || rect.right <= canvas.left || rect.left >= canvas.right || rect.bottom <= canvas.top || rect.top >= canvas.bottom) continue;
        const panel = element.closest('[data-module="executors"]')?.getBoundingClientRect();
        const edge = panel ? { x: origin.x >= panel.right ? panel.right : panel.left, y: rect.top + rect.height / 2 } : cardEdge(origin, rect);
        const x = edge.x - canvas.left, y = edge.y - canvas.top;
        const world = new Vector3(x / canvas.width * 2 - 1, 1 - y / canvas.height * 2, 0).unproject(camera);
        result.push({ id: element.dataset.sceneAnchor!, x: world.x, y: world.y, pixelX: x, pixelY: y });
      }
      setAnchors(old => JSON.stringify(old) === JSON.stringify(result) ? old : result);
      gl.domElement.dataset.linkAnchors = JSON.stringify(result);
      gl.domElement.dispatchEvent(new CustomEvent('luna-scene-anchors', { detail: result }));
    };
    const schedule = () => { cancelAnimationFrame(frame); frame = requestAnimationFrame(measure); };
    const observer = new ResizeObserver(schedule);
    const watch = () => { observer.disconnect(); observer.observe(gl.domElement); for (const element of root.querySelectorAll('[data-scene-anchor]')) observer.observe(element); schedule(); };
    const mutations = new MutationObserver(watch);
    mutations.observe(root, { subtree: true, childList: true, attributes: true, attributeFilter: ['data-scene-anchor'] });
    root.addEventListener('scroll', schedule, true); window.addEventListener('resize', schedule); watch();
    return () => { cancelAnimationFrame(frame); observer.disconnect(); mutations.disconnect(); root.removeEventListener('scroll', schedule, true); window.removeEventListener('resize', schedule); };
  }, [gl, camera, size, enabled, view]);
  useEffect(() => {
    const centre = new Vector3(0, .6, 0).project(camera), x = (centre.x + 1) * size.width / 2, y = (1 - centre.y) * size.height / 2;
    onLabels?.(anchors.flatMap(anchor => {
      const task = routeTask(view.links, anchor.id);
      if (!view.online || !task || !['running', 'awaiting_confirmation'].includes(task.status)) return [];
      return [{ id: anchor.id, x: x + (anchor.pixelX - x) * .72, y: y + (anchor.pixelY - y) * .72 - 20, text: task.flow ? 'Выполняет поручение' : 'Ждёт «да»' }];
    }));
    gl.domElement.dataset.linkActivity = JSON.stringify(anchors.map(anchor => { const task = routeTask(view.links, anchor.id); return { id: anchor.id, ...linkActivity(view.online, task?.status, !!effects.find(effect => effect.taskId === task?.taskId)) }; }));
  }, [anchors, view, onLabels, camera, size, gl, effects]);
  return <>{anchors.map(anchor => <Connection key={anchor.id} anchor={anchor} view={view} effect={effects.find(effect => effect.kind !== 'error' && view.links.some(link => link.taskId === effect.taskId && anchor.id === `executor:${link.executor}`))} reduced={reduced} />)}
    {leaving.map(anchor => <Connection key={`leaving:${anchor.id}`} anchor={anchor} view={view} reduced={reduced} leaving onGone={drop} />)}</>;
}
