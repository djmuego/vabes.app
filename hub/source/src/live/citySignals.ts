import type { GalaxyView, LaneView } from '../adapter/types';

export type CitySignalKind = 'work' | 'alert' | 'decision' | 'progress' | 'complete' | 'handoff' | 'fixed' | 'deployed';
export type CitySignal = Readonly<{ projectId: string; kind: CitySignalKind }>;

const PRIORITY: Record<CitySignalKind, number> = {
  work: 1, progress: 2, handoff: 3, fixed: 4, deployed: 5, complete: 6, decision: 7, alert: 8,
};

function laneSignal(lane: LaneView, previous: LaneView): CitySignalKind | null {
  if (lane.status.key !== previous.status.key && lane.status.key === 'help') return 'alert';
  if (lane.status.key !== previous.status.key && lane.status.key === 'limit') return 'alert';
  const last = lane.last;
  if (last?.at != null && (previous.last?.at == null || last.at > previous.last.at)) {
    if (/^(blocked|fail|error)$/i.test(last.type)) return 'alert';
    if (/^(decide|decision|question)$/i.test(last.type)) return 'decision';
    if (/^(deploy|deployed)$/i.test(last.type)) return 'deployed';
    if (/^(fix|fixed)$/i.test(last.type)) return 'fixed';
    if (/^(ready|review|done|release|accept)$/i.test(last.type)) return 'handoff';
  }
  return lane.inIteration && !previous.inIteration ? 'work' : null;
}

export function createCitySignalTracker() {
  let lanes: Map<string, LaneView> | null = null;
  let readiness: Map<string, number | null> | null = null;

  return (view: Pick<GalaxyView, 'projects' | 'lanes'>, live: boolean): CitySignal[] => {
    if (!live) { lanes = readiness = null; return []; }

    const nextReadiness = new Map(view.projects.map(project => [project.id, project.readiness]));
    const nextLanes = new Map(view.lanes.map(lane => [lane.id, lane]));
    const signals = new Map<string, CitySignalKind>();
    const note = (projectId: string, kind: CitySignalKind) => {
      const prior = signals.get(projectId);
      if (!prior || PRIORITY[kind] > PRIORITY[prior]) signals.set(projectId, kind);
    };

    if (readiness && lanes) {
      for (const [id, value] of nextReadiness) {
        const previous = readiness.get(id);
        if (value != null && previous != null && value > previous) note(id, value === 100 ? 'complete' : 'progress');
      }
      for (const [id, lane] of nextLanes) {
        const previous = lanes.get(id);
        if (!previous || previous.parentId !== lane.parentId || !nextReadiness.has(lane.parentId)) continue;
        const signal = laneSignal(lane, previous);
        if (signal) note(lane.parentId, signal);
      }
    }
    lanes = nextLanes;
    readiness = nextReadiness;
    return Array.from(signals, ([projectId, kind]) => ({ projectId, kind }));
  };
}
