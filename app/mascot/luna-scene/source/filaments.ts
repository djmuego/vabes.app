import { BufferGeometry, Color, Float32BufferAttribute, Vector3 } from 'three';
import { coreBands, hybridBands, WAVE_RIBBON_ID } from './core-paths';

function geometry(position: number[], color: number[]) {
  return new BufferGeometry().setAttribute('position', new Float32BufferAttribute(position, 3)).setAttribute('color', new Float32BufferAttribute(color, 3));
}
/** Seeded material geometry; never sampled again when a frame or message arrives. */
export function coreGeometry(low: boolean, image = false) {
  const positions: number[] = [], uv: number[] = [], orbit: number[] = [], indices: number[] = [];
  const nodePositions: number[] = [], nodeColors: number[] = [], sizes: number[] = [];
  const dustPositions: number[] = [], dustColors: number[] = [], network: number[] = [], networkColors: number[] = [], filaments: number[] = [], filamentColors: number[] = [];
  const ice = new Color('#7FD8FF'), blue = new Color('#4FB3FF'), gold = new Color('#F5C46B'), champagne = new Color('#FFD678');
  let seed = 112358;
  const random = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  const bands = image ? hybridBands(low) : coreBands(low), steps = bands[0].points.length - 1;
  const ribbon = (curve: Vector3[], width: number, id: number, facing: boolean) => {
    const start = positions.length / 3;
    for (let i = 0; i < curve.length; i++) {
      const tangent = curve[Math.min(curve.length - 1, i + 1)].clone().sub(curve[Math.max(0, i - 1)]).normalize();
      const radial = curve[i].clone().addScaledVector(tangent, -curve[i].dot(tangent));
      const taper = facing ? .5 + .5 * Math.sin(i / (curve.length - 1) * Math.PI) ** 2 : .8 + .2 * Math.sin(i / curve.length * 6 + id) ** 2;
      const side = (facing ? new Vector3(-tangent.y, tangent.x, .12 * Math.sin(i / curve.length * 6)) : radial).normalize().multiplyScalar(width * taper / 2);
      for (const edge of [-1, 1]) { const point = curve[i].clone().addScaledVector(side, edge * 3); positions.push(point.x, point.y, point.z); uv.push(edge < 0 ? -1 : 2, i / (curve.length - 1)); orbit.push(id); }
      if (i < curve.length - 1) { const a = start + i * 2; indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    }
  };
  // Stars stay where they were: the B9 wave ribbons do not reseed the node layout.
  const paths = bands.filter(band => band.id < WAVE_RIBBON_ID).map(band => band.points);
  for (const band of bands) {
    ribbon(band.points, band.width, band.id, band.facing);
    // Fine, coherent outlines around the bands, rather than straight chords across the face.
    const outlines = band.id >= 48 && band.id <= 51 ? low ? 1 : 2 : 0;
    for (let strand = 0; strand < outlines; strand++) for (let i = 0; i < steps; i++) for (const j of [i, i + 1]) {
      const p = band.points[j].clone(), t = j / steps * Math.PI * 2;
      const spread = (strand - 2) * .012 + .022 * Math.sin(t * 3 + band.id + strand * .35);
      p.multiplyScalar(1.02 + spread);
      filaments.push(p.x, p.y, p.z);
      const light = .025 + .25 * Math.max(0, (p.z + .35) / 1.35) ** 2;
      filamentColors.push(champagne.r * light, champagne.g * light, champagne.b * light);
    }
  }
  const landmarks = [[-.01, .84, .55], [.01, -.84, .25], [-.82, .025, .35], [.82, .03, .35], [-.46, -.51, .65], [.445, .33, .6]];
  const principalPaths = bands.filter(band => band.id >= 48 && band.id <= 51).map(band => band.points);
  for (let i = 0; i < (image ? 64 : low ? 80 : 100); i++) {
    const z = random() * 2 - 1, angle = random() * Math.PI * 2, radius = random() ** .65 * .84;
    const point = i < landmarks.length ? new Vector3(...landmarks[i]) : i < 20 && !image ? principalPaths[i % principalPaths.length][Math.floor(random() * steps)] : i < 80 ? paths[i % paths.length][Math.floor(random() * steps)] : new Vector3(Math.sqrt(1 - z * z) * Math.cos(angle) * radius, Math.sqrt(1 - z * z) * Math.sin(angle) * radius, z * radius);
    nodePositions.push(point.x, point.y, point.z);
    const color = [4, 5, 9, 13, 17, 25, 33, 57].includes(i) ? gold.clone().multiplyScalar(1.8) : ice;
    nodeColors.push(color.r, color.g, color.b);
    sizes.push(i < 6 ? 38 + random() * 10 : i < 20 ? 22 + random() * 12 : 3 + random() * 4);
  }
  for (let i = 0; i < (image ? 0 : low ? 80 : 150); i++) {
    const z = random() * 2 - 1, angle = random() * Math.PI * 2, radius = random() ** .65 * .9;
    dustPositions.push(Math.sqrt(1 - z * z) * Math.cos(angle) * radius, Math.sqrt(1 - z * z) * Math.sin(angle) * radius, z * radius);
    dustColors.push(blue.r, blue.g, blue.b);
  }
  const edges = new Set<string>(), nodeCount = nodePositions.length / 3;
  for (let i = 0; i < (low ? 40 : 80); i++) {
    const a = i % Math.min(100, nodeCount);
    let nearest = -1, distance = Infinity;
    for (let b = 0; b < nodeCount; b++) {
      const key = `${Math.min(a, b)}:${Math.max(a, b)}`;
      const d = (nodePositions[a * 3] - nodePositions[b * 3]) ** 2 + (nodePositions[a * 3 + 1] - nodePositions[b * 3 + 1]) ** 2 + (nodePositions[a * 3 + 2] - nodePositions[b * 3 + 2]) ** 2;
      if (d > .0025 && d < distance && !edges.has(key)) { nearest = b; distance = d; }
    }
    if (nearest < 0) continue;
    edges.add(`${Math.min(a, nearest)}:${Math.max(a, nearest)}`);
    network.push(...nodePositions.slice(a * 3, a * 3 + 3), ...nodePositions.slice(nearest * 3, nearest * 3 + 3));
    networkColors.push(ice.r, ice.g, ice.b, ice.r, ice.g, ice.b);
  }
  const ribbons = new BufferGeometry().setAttribute('position', new Float32BufferAttribute(positions, 3)).setAttribute('uv', new Float32BufferAttribute(uv, 2)).setAttribute('aOrbit', new Float32BufferAttribute(orbit, 1));
  ribbons.setIndex(indices);
  const nodes = geometry(nodePositions, nodeColors).setAttribute('aSize', new Float32BufferAttribute(sizes, 1));
  return { ribbons, nodes, dust: geometry(dustPositions, dustColors), network: geometry(network, networkColors), filaments: geometry(filaments, filamentColors) };
}
