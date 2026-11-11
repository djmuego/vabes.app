/**
 * View model + saved visual layout -> React Flow nodes and edges.
 * View ids ('hub', 'project:<key>', 'lane:<n>') are presentation ids; they reference board
 * entities but never act on them. Edges are static facts of the hierarchy (hub -> project -> lane);
 * the only motion is a CSS dash on edges whose target lane is in an iteration right now.
 */
import { MarkerType, type Edge, type Node } from '@xyflow/react';
import { agoText } from '../adapter/statusAdapter';
import type { GalaxyView, HubView, LaneView, ProjectView } from '../adapter/types';
import { buildingNodeId, SIZE, type XY } from '../layout/galaxyLayout';
import { readinessLabel } from '../layout/construction';
import { projectDepotProviders, type DepotProvider } from '../layout/projectDepot';
import type { SavedLayout, Theme } from '../persistence/layoutStore';

type TeamControl = { expanded: boolean; onToggle: () => void };
export type HubNodeData = { hub: HubView; pinned: boolean; team: TeamControl };
export type ProjectNodeData = { project: ProjectView; pinned: boolean; team: TeamControl };
export type BuildingNodeData = { project: ProjectView; pinned: boolean; depotProviders?: DepotProvider[] };
export type LaneNodeData = { lane: LaneView; now: number; pinned: boolean };

export type HubFlowNode = Node<HubNodeData, 'hub'>;
export type ProjectFlowNode = Node<ProjectNodeData, 'project'>;
export type BuildingFlowNode = Node<BuildingNodeData, 'building'>;
export type LaneFlowNode = Node<LaneNodeData, 'lane'>;
export type GalaxyFlowNode = HubFlowNode | ProjectFlowNode | BuildingFlowNode | LaneFlowNode;

export type FlowEdgeData = { active: boolean; muted: boolean; pulse: boolean; offset: number; site: boolean };
export type GalaxyFlowEdge = Edge<FlowEdgeData, 'flow'>;

const EDGE_COLORS: Record<Theme, { idle: string; active: string; muted: string }> = {
  light: { idle: '#C3BBAD', active: '#8C7A5B', muted: '#DDD8CF' },
  dark: { idle: '#56534E', active: '#D6C4A5', muted: '#3A3936' },
};

/** Collapsed teams and explicitly hidden nodes stay out of the city viewport. */
export function effectiveHidden(view: GalaxyView, hidden: string[], expanded: ReadonlySet<string>): Set<string> {
  const set = new Set(hidden);
  for (const project of view.projects) {
    if (set.has(project.id)) set.add(buildingNodeId(project.key));
    if (set.has(project.id) || !expanded.has(project.id)) project.laneIds.forEach(id => set.add(id));
  }
  if (set.has('hub') || !expanded.has('hub')) view.hub.laneIds.forEach(id => set.add(id));
  return set;
}

function laneAria(lane: LaneView, now: number): string {
  const last = lane.last ? `Последнее: ${lane.last.line}, ${agoText(lane.last.at, now)}.` : 'Последнего результата нет.';
  const today = lane.cap !== null && lane.capUsed !== null ? `Сегодня ${lane.capUsed} из ${lane.cap}.` : '';
  return `Линия ${lane.title}, ${lane.projectName}. Статус: ${lane.status.label} — ${lane.status.reason}. ${today} ${last}`;
}

function projectAria(project: ProjectView): string {
  const parts = [`Проект ${project.name}${project.priority ? ', приоритет номер один' : ''}.`];
  parts.push(readinessLabel(project.readiness) + '.');
  if (project.goal) parts.push(`Цель: ${project.goal}.`);
  if (project.blockerShort) parts.push(`Мешает: ${project.blockerShort}.`);
  parts.push(`В итерации ${project.inIterationCount} из ${project.laneIds.length} линий.`);
  if (project.release) parts.push(`Идёт выпуск ${project.release.rc}.`);
  return parts.join(' ');
}

function hubAria(hub: HubView): string {
  return `${hub.title}. Свободно памяти ${hub.ramFreeGB ?? '—'} из ${hub.ramTotalGB ?? '—'} ГБ, процессор ${hub.cpu ?? '—'}%. В итерации ${hub.counts.working ?? '—'}, ждут ${hub.counts.idle ?? '—'}, остановлены ${hub.counts.stopped ?? '—'}.`;
}

export function buildNodes(
  view: GalaxyView, defaults: Record<string, XY>, layout: SavedLayout,
  expanded: ReadonlySet<string>, onToggleTeam: (id: string) => void,
): GalaxyFlowNode[] {
  const hidden = effectiveHidden(view, layout.hidden, expanded);
  const pinned = new Set(layout.pinned);
  const parents = new Map(view.hub.laneIds.map(id => [id, 'hub']));
  for (const project of view.projects) {
    parents.set(buildingNodeId(project.key), project.id);
    for (const id of project.laneIds) parents.set(id, project.id);
  }
  const team = (id: string): TeamControl => ({ expanded: expanded.has(id), onToggle: () => onToggleTeam(id) });
  const position = (id: string): XY => {
    if (layout.positions[id]) return layout.positions[id];
    const base = defaults[id] ?? { x: 0, y: 0 };
    const parent = parents.get(id);
    if (!parent || !defaults[parent] || !layout.positions[parent] || pinned.has(id)) return base;
    return { x: base.x + layout.positions[parent].x - defaults[parent].x, y: base.y + layout.positions[parent].y - defaults[parent].y };
  };
  const common = (id: string) => ({
    id,
    position: position(id),
    draggable: !pinned.has(id),
    hidden: hidden.has(id),
    deletable: false,
    connectable: false,
    selectable: true,
  });

  const nodes: GalaxyFlowNode[] = [
    {
      ...common('hub'),
      type: 'hub',
      width: SIZE.hub.w,
      height: SIZE.hub.h,
      ariaLabel: hubAria(view.hub),
      data: { hub: view.hub, pinned: pinned.has('hub'), team: team('hub') },
    },
  ];
  for (const project of view.projects) {
    nodes.push({
      ...common(project.id),
      type: 'project',
      width: SIZE.project.w,
      height: SIZE.project.h,
      ariaLabel: projectAria(project),
      data: { project, pinned: pinned.has(project.id), team: team(project.id) },
    });
    const id = buildingNodeId(project.key);
    nodes.push({
      ...common(id),
      type: 'building',
      width: SIZE.building.w,
      height: SIZE.building.h,
      ariaLabel: `Стройплощадка проекта «${project.name}». ${readinessLabel(project.readiness)}.`,
      data: { project, pinned: pinned.has(id), depotProviders: projectDepotProviders(project.id, project.laneIds, view.lanes) },
    });
  }
  for (const lane of view.lanes) {
    nodes.push({
      ...common(lane.id),
      type: 'lane',
      width: SIZE.lane.w,
      height: SIZE.lane.h,
      ariaLabel: laneAria(lane, view.now),
      data: { lane, now: view.now, pinned: pinned.has(lane.id) },
    });
  }
  return nodes;
}

export function buildEdges(
  view: GalaxyView, layout: SavedLayout, theme: Theme, expanded: ReadonlySet<string>, pulseTargets: ReadonlySet<string> = new Set(),
): GalaxyFlowEdge[] {
  const hidden = effectiveHidden(view, layout.hidden, expanded);
  const colors = EDGE_COLORS[theme];
  const lanes = new Map(view.lanes.map((l) => [l.id, l]));
  const names = new Map<string, string>([['hub', view.hub.title], ...view.projects.map((p): [string, string] => [p.id, p.name])]);

  const make = (source: string, target: string, sourceHandle: string, targetHandle: string, offset: number, site = false): GalaxyFlowEdge => {
    const lane = lanes.get(target);
    const active = lane?.inIteration === true;
    const muted = lane ? lane.status.key === 'off' || lane.status.key === 'nodata' : false;
    const color = active ? colors.active : muted ? colors.muted : colors.idle;
    const targetName = lane ? lane.title : names.get(target) ?? target;
    return {
      id: `e:${source}->${target}`,
      source,
      target,
      sourceHandle,
      targetHandle,
      type: 'flow',
      data: { active, muted, pulse: pulseTargets.has(target), offset, site },
      hidden: hidden.has(source) || hidden.has(target),
      selectable: false,
      focusable: false,
      deletable: false,
      reconnectable: false,
      markerEnd: site ? undefined : { type: MarkerType.ArrowClosed, width: 13, height: 13, color },
      ariaLabel: `${names.get(source) ?? source} → ${targetName}${active ? ' (идёт итерация)' : ''}`,
    };
  };

  const edges: GalaxyFlowEdge[] = [];
  for (const laneId of view.hub.laneIds) edges.push(make('hub', laneId, 'out-bottom', 'in-left', 16));
  for (const project of view.projects) {
    const siteId = buildingNodeId(project.key);
    names.set(siteId, `Стройплощадка проекта «${project.name}»`);
    edges.push(make('hub', project.id, 'out-bottom', 'in-top', 18));
    edges.push(make(project.id, siteId, 'out-building', 'in-project', 8, true));
    for (const laneId of project.laneIds) edges.push(make(project.id, laneId, 'out-tree', 'in-left', 8));
  }
  // Draw active edges on top (stable sort keeps the rest in order).
  return edges.sort((a, b) => Number(a.data?.active ?? false) - Number(b.data?.active ?? false));
}

/** Keep React Flow's measurements, selection and in-flight drags when fresh data arrives. */
export function mergeNodes(previous: GalaxyFlowNode[], next: GalaxyFlowNode[]): GalaxyFlowNode[] {
  const byId = new Map(previous.map((n) => [n.id, n]));
  return next.map((node) => {
    const old = byId.get(node.id);
    if (!old) return node;
    return {
      ...node,
      position: old.dragging ? old.position : node.position,
      dragging: old.dragging,
      selected: old.selected,
      measured: old.measured,
    } as GalaxyFlowNode;
  });
}
