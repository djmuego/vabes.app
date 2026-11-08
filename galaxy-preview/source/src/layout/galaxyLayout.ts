/**
 * Deterministic "constellation columns" layout: the hub on top, one column per project
 * (priority project first), the project's lanes stacked under it with a tree connector,
 * lanes that serve all projects next to the hub. Fixed card sizes keep it stable between
 * snapshots, so a live update never shuffles the map.
 */
import type { GalaxyView } from '../adapter/types';

export interface XY {
  x: number;
  y: number;
}

export const SIZE = {
  hub: { w: 360, h: 112 },
  project: { w: 336, h: 142 },
  lane: { w: 308, h: 90 },
} as const;

const LANE_INDENT = SIZE.project.w - SIZE.lane.w; // 28: room for the tree connector
const COLUMN_GAP = 36;
const HUB_TO_PROJECTS = 64;
const PROJECT_TO_LANES = 22;
const LANE_GAP = 8;
const HUB_LANE_GAP = 48;
const MAX_COLUMNS = 5;
const ROW_GAP = 56;

export function computeLayout(view: GalaxyView): Record<string, XY> {
  const positions: Record<string, XY> = {};
  const projects = view.projects;
  const columns = Math.max(1, Math.min(MAX_COLUMNS, projects.length));
  const rowWidth = columns * SIZE.project.w + (columns - 1) * COLUMN_GAP;

  const hubX = Math.round((rowWidth - SIZE.hub.w) / 2);
  positions.hub = { x: hubX, y: 0 };

  // Lanes that serve every project sit beside the hub: right, left, right, ...
  view.hub.laneIds.forEach((id, i) => {
    const right = i % 2 === 0;
    const level = Math.floor(i / 2);
    positions[id] = {
      x: right ? hubX + SIZE.hub.w + HUB_LANE_GAP : hubX - HUB_LANE_GAP - SIZE.lane.w,
      y: Math.round((SIZE.hub.h - SIZE.lane.h) / 2) + level * (SIZE.lane.h + LANE_GAP),
    };
  });

  let rowTop = SIZE.hub.h + HUB_TO_PROJECTS;
  for (let start = 0; start < projects.length; start += columns) {
    const row = projects.slice(start, start + columns);
    let rowBottom = rowTop + SIZE.project.h;
    row.forEach((project, c) => {
      const x = c * (SIZE.project.w + COLUMN_GAP);
      positions[project.id] = { x, y: rowTop };
      project.laneIds.forEach((laneId, j) => {
        const y = rowTop + SIZE.project.h + PROJECT_TO_LANES + j * (SIZE.lane.h + LANE_GAP);
        positions[laneId] = { x: x + LANE_INDENT, y };
        rowBottom = Math.max(rowBottom, y + SIZE.lane.h);
      });
    });
    rowTop = rowBottom + ROW_GAP;
  }

  // Defensive: any lane the rules above did not place goes into a row below everything.
  let spare = 0;
  for (const lane of view.lanes) {
    if (positions[lane.id]) continue;
    positions[lane.id] = { x: spare * (SIZE.lane.w + COLUMN_GAP), y: rowTop };
    spare += 1;
  }
  return positions;
}
