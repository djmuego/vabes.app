import { CatmullRomCurve3, Euler, Vector3 } from 'three';

export interface CoreBand { points: Vector3[]; width: number; id: number; facing: boolean }
export const CORE_RADIUS = .84;

/** First orbit id of the B9 wave ribbons; the shaders give ids from here on their own life. */
export const WAVE_RIBBON_ID = 80; // above every proc band id (crown ends at 71)
/**
 * Four wave ribbons, one per tetrahedron face, so they cover the sphere evenly and none of them
 * dominates while it turns (B9, карта §22: «единственная главная лента исчезает как класс»).
 * Each is a great circle inside the shell with its own phase of a gentle S-wave out of its plane.
 */
const WAVE_NORMALS = [[1, 1, 1], [1, -1, -1], [-1, 1, -1], [-1, -1, 1]] as const;
function waveRibbons(steps: number): CoreBand[] {
  return WAVE_NORMALS.map((normal, index) => {
    const n = new Vector3(...normal).normalize(), u = new Vector3(0, 0, 1).cross(n).normalize(), v = n.clone().cross(u);
    const points = Array.from({ length: steps + 1 }, (_, step) => {
      const t = step / steps * Math.PI * 2, r = CORE_RADIUS * .9;
      return u.clone().multiplyScalar(Math.cos(t) * r).addScaledVector(v, Math.sin(t) * r).addScaledVector(n, r * .09 * Math.sin(t * 2 + index * 1.9));
    });
    return { id: WAVE_RIBBON_ID + index, points, width: .009, facing: true };
  });
}

/** B+ overlays stay hair-thin: the accepted bitmap retains the visual hierarchy. */
export function hybridBands(low: boolean): CoreBand[] {
  const steps = low ? 100 : 220;
  return [...Array.from({ length: 14 }, (_, id) => {
    const petal = id >= 10, orbit = petal ? id + 50 : id;
    const tilt = new Euler(id * .73 + .2, id * 2.39996, id * .37);
    const points = Array.from({ length: steps + 1 }, (_, step) => {
      const t = step / steps * Math.PI * 2;
      return new Vector3(Math.cos(t) * CORE_RADIUS * (petal ? 1.12 + (id - 10) * .04 : 1), Math.sin(t) * CORE_RADIUS, .02 * Math.sin(t * 2 + id)).applyEuler(tilt);
    });
    return { id: orbit, points, width: petal ? .003 : .002, facing: true };
  }), ...waveRibbons(steps)];
}

/** The principal contours follow the reference's north/side/south crossings. */
export function coreBands(low: boolean): CoreBand[] {
  const steps = low ? 100 : 220, bands: CoreBand[] = [];
  for (let id = 0; id < (low ? 40 : 48); id++) {
    const tilt = new Euler(id * .73, id * 2.39996, Math.sin(id * 1.7));
    const points: Vector3[] = [], phase = id * 1.618;
    for (let step = 0; step <= steps; step++) {
      const t = step / steps * Math.PI * 2;
      const point = new Vector3(Math.cos(t), Math.sin(t), .045 * Math.sin(t * 2 + phase)).normalize().multiplyScalar(CORE_RADIUS).applyEuler(tilt);
      points.push(point);
    }
    bands.push({ id, points, width: .0022 + id % 3 * .0005, facing: false });
  }
  const swirls = [
    [[-.79, .15, -.15], [-.64, .42, .19], [-.39, .49, .56], [-.13, .23, .72], [.09, -.07, .7], [.37, -.31, .47], [.66, -.24, .18], [.8, -.02, -.12]],
    [[-.69, .23, -.25], [-.7, -.28, .12], [-.43, -.61, .4], [-.05, -.49, .5], [.08, -.04, .05], [.35, .37, -.22], [.56, .54, -.3], [.79, .17, -.15]],
  ];
  swirls.forEach((path, i) => bands.push({ id: 48 + i, points: new CatmullRomCurve3(path.map(p => new Vector3(...p))).getPoints(steps), width: i === 0 ? .116 : .1, facing: true }));
  const petals = [[.65, .15, .3], [.85, .4, 1.1], [.35, .8, -.6], [.75, -.25, 2.1], [.42, .18, -.8], [-.5, .25, .7]];
  petals.forEach((angles, index) => {
    const tilt = new Euler(...angles), points: Vector3[] = [];
    for (let step = 0; step <= steps; step++) {
      const t = step / steps * Math.PI * 2;
      points.push(new Vector3(Math.cos(t) * CORE_RADIUS * 1.22, Math.sin(t) * CORE_RADIUS * 1.06, 0).applyEuler(tilt));
    }
    bands.push({ id: 50 + index, points, width: index < 2 ? .1 + index * .01 : .021 + index % 3 * .003, facing: false });
  });
  // A light outer crown leaves the dark body visible between the glass petals.
  for (let index = 0; index < (low ? 10 : 12); index++) {
    const tilt = new Euler(index * .51 + .2, index * 2.39996, index * .37);
    const points: Vector3[] = [];
    for (let step = 0; step <= steps; step++) {
      const t = step / steps * Math.PI * 2;
      points.push(new Vector3(Math.cos(t) * CORE_RADIUS * (1.12 + index % 4 * .04), Math.sin(t) * CORE_RADIUS * 1.05, 0).applyEuler(tilt));
    }
    bands.push({ id: 60 + index, points, width: .04 + index % 3 * .006, facing: false });
  }
  return bands;
}
