const EFFECTS = {
  hammer: 'strike',
  saw: 'sawdust',
  drill: 'drill',
  wrench: 'repair',
  bolt: 'repair',
  weld: 'weld',
  cable: 'test',
  paint: 'paint',
  crate: 'delivery',
  wheel: 'delivery',
  brick: 'masonry',
  sweep: 'sawdust',
  scan: 'scan',
  inspect: 'scan',
  measure: 'scan',
  blueprint: 'scan',
  test: 'test',
  prefab: 'fabricate',
  pairCode: 'code',
  calibrateGate: 'scan',
  releaseLever: 'assembly',
  patchPanel: 'repair',
  probeFoundation: 'strike',
  teamSaw: 'sawdust',
  teamBeam: 'assembly',
  liftModule: 'assembly',
  repairAssist: 'repair',
  syncWiring: 'test',
  siteShield: 'shield',
  excavate: 'sawdust',
  loadAggregate: 'delivery',
  dumpGravel: 'delivery',
  compactRoad: 'drill',
  hoistGirder: 'assembly',
  mixConcrete: 'masonry',
  pourFoundation: 'masonry',
  cutTile: 'sawdust',
  paintStencil: 'paint',
  checkLevel: 'scan',
  sprayWash: 'paint',
  rollAsphalt: 'repair',
  surveyTripod: 'scan',
  ladderWork: 'assembly',
  tractorInspect: 'scan',
  sealJoint: 'repair',
  whipCrack: 'strike',
  shareGingerbread: 'gingerbread',
  waterPlant: 'watering',
  prunePlant: 'pruning',
  fertilizePlant: 'feeding',
  complete: 'complete',
} as const;

export type BuildingEffect = (typeof EFFECTS)[keyof typeof EFFECTS];
export type BuildingPulse = Readonly<{
  sequence: number;
  effect: BuildingEffect;
  durationMs: number;
}>;

type Listener = (pulse: BuildingPulse | null) => void;
const listeners = new Map<string, Set<Listener>>();
let sequence = 0;

export function subscribeBuildingActivity(projectId: string, listener: Listener): () => void {
  const project = listeners.get(projectId) ?? new Set<Listener>();
  project.add(listener);
  listeners.set(projectId, project);
  return () => {
    project.delete(listener);
    if (!project.size && listeners.get(projectId) === project) listeners.delete(projectId);
  };
}

export function pulseBuilding(projectId: string, actionId: string, durationMs = 2200): boolean {
  const project = listeners.get(projectId);
  if (!project?.size || !Object.prototype.hasOwnProperty.call(EFFECTS, actionId)) return false;
  const duration = Number.isFinite(durationMs) && durationMs > 0 ? durationMs : 2200;
  const pulse: BuildingPulse = {
    sequence: ++sequence,
    effect: EFFECTS[actionId as keyof typeof EFFECTS],
    durationMs: Math.min(5000, Math.max(650, duration)),
  };
  for (const listener of project) listener(pulse);
  return true;
}

export function clearBuildingActivity(projectId: string): void {
  for (const listener of listeners.get(projectId) ?? []) listener(null);
}
