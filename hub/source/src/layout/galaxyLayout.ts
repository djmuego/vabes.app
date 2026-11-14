/**
 * Place each project and its site in one district. Expanded teams reserve
 * room beneath their district without changing its horizontal alignment.
 */
import type { GalaxyView } from '../adapter/types';

export interface XY {
  x: number;
  y: number;
}

export const SIZE = {
  hub: { w: 360, h: 132 },
  project: { w: 278, h: 208 },
  building: { w: 336, h: 380 },
  lane: { w: 278, h: 90 },
} as const;

const DISTRICT_GAP = 108;
const PAIR_GAP = 78;
const DISTRICT_WIDTH = SIZE.project.w + PAIR_GAP + SIZE.building.w;
const HUB_TO_PROJECTS = 122;
const PROJECT_TO_TEAM = 16;
const LANE_GAP = 10;
const MAX_COLUMNS = 3;
const ROW_GAP = 116;

export const buildingNodeId = (projectKey: string): string => 'building:' + projectKey;

export function computeLayout(view: GalaxyView, expanded: ReadonlySet<string> = new Set(), compact = false): Record<string, XY> {
  const positions: Record<string, XY> = {};
  const columns = Math.max(1, Math.min(compact ? 2 : MAX_COLUMNS, view.projects.length));
  const rowWidth = columns * DISTRICT_WIDTH + (columns - 1) * DISTRICT_GAP;
  const hubX = Math.round((rowWidth - SIZE.hub.w) / 2);
  positions.hub = { x: hubX, y: 0 };

  let rowTop = SIZE.hub.h + HUB_TO_PROJECTS;
  for (const [i, id] of view.hub.laneIds.entries()) {
    const y = SIZE.hub.h + HUB_TO_PROJECTS + i * (SIZE.lane.h + LANE_GAP);
    positions[id] = { x: hubX + Math.round((SIZE.hub.w - SIZE.lane.w) / 2), y };
    if (expanded.has('hub')) rowTop = y + SIZE.lane.h + ROW_GAP;
  }

  for (let start = 0; start < view.projects.length; start += columns) {
    const row = view.projects.slice(start, start + columns);
    const origin = Math.round((rowWidth - (row.length * DISTRICT_WIDTH + (row.length - 1) * DISTRICT_GAP)) / 2);
    let rowBottom = rowTop + SIZE.building.h;
    row.forEach((project, c) => {
      const x = origin + c * (DISTRICT_WIDTH + DISTRICT_GAP);
      const cardTop = rowTop + Math.round((SIZE.building.h - SIZE.project.h) / 2);
      positions[project.id] = { x, y: cardTop };
      positions[buildingNodeId(project.key)] = { x: x + SIZE.project.w + PAIR_GAP, y: rowTop };
      project.laneIds.forEach((id, j) => {
        const y = cardTop + SIZE.project.h + PROJECT_TO_TEAM + j * (SIZE.lane.h + LANE_GAP);
        positions[id] = { x, y };
        if (expanded.has(project.id)) rowBottom = Math.max(rowBottom, y + SIZE.lane.h);
      });
    });
    rowTop = rowBottom + ROW_GAP;
  }

  let spare = 0;
  for (const lane of view.lanes) {
    if (positions[lane.id]) continue;
    positions[lane.id] = { x: spare * (SIZE.lane.w + DISTRICT_GAP), y: rowTop };
    spare += 1;
  }
  return positions;
}
