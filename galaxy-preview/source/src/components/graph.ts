/**
 * View model + saved visual layout -> React Flow nodes and edges.
 * View ids ('hub', 'project:<key>', 'lane:<n>') are presentation ids; they reference board
 * entities but never act on them. Edges are static facts of the hierarchy (hub -> project -> lane);
 * the only motion is a CSS dash on edges whose target lane is in an iteration right now.
 */
import { MarkerType, type Edge, type Node } from '@xyflow/react';
import { agoText } from '../adapter/statusAdapter';
import type { GalaxyView, HubView, LaneView, ProjectView } from '../adapter/types';
import { SIZE, type XY } from '../layout/galaxyLayout';
import type { SavedLayout, Theme } from '../persistence/layoutStore';

export type HubNodeData = { hub: HubView; pinned: boolean };
export type ProjectNodeData = { project: ProjectView; pinned: boolean };
export type LaneNodeData = { lane: LaneView; now: number; pinned: boolean };

export type HubFlowNode = Node<HubNodeData, 'hub'>;
export type ProjectFlowNode = Node<ProjectNodeData, 'project'>;
export type LaneFlowNode = Node<LaneNodeData, 'lane'>;
export type GalaxyFlowNode = HubFlowNode | ProjectFlowNode | LaneFlowNode;

export type FlowEdgeData = { active: boolean; muted: boolean; offset: number };
export type GalaxyFlowEdge = Edge<FlowEdgeData, 'flow'>;

const EDGE_COLORS: Record<Theme, { idle: string; active: string; muted: string }> = {
  light: { idle: '#C3BBAD', active: '#8C7A5B', muted: '#DDD8CF' },
  dark: { idle: '#56534E', active: '#D6C4A5', muted: '#3A3936' },
};

/** Hidden ids plus the lanes of hidden projects (a hidden project takes its lanes with it). */
export function effectiveHidden(view: GalaxyView, hidden: string[]): Set<string> {
  const set = new Set(hidden);
  for (const project of view.projects) {
    if (set.has(project.id)) project.laneIds.forEach((id) => set.add(id));
  }
  return set;
}

function laneAria(lane: LaneView, now: number): string {
  const last = lane.last ? `Последнее: ${lane.last.line}, ${agoText(lane.last.at, now)}.` : 'Последнего результата нет.';
  const today = lane.cap !== null && lane.capUsed !== null ? `Сегодня ${lane.capUsed} из ${lane.cap}.` : '';
  return `Линия ${lane.title}, ${lane.projectName}. Статус: ${lane.status.label} — ${lane.status.reason}. ${today} ${last}`;
}

function projectAria(project: ProjectView): string {
  const parts = [`Проект ${project.name}${project.priority ? ', приоритет номер один' : ''}.`];
  if (project.goal) parts.push(`Цель: ${project.goal}.`);
  if (project.blockerShort) parts.push(`Мешает: ${project.blockerShort}.`);
  parts.push(`В итерации ${project.inIterationCount} из ${project.laneIds.length} линий.`);
  if (project.release) parts.push(`Идёт выпуск ${project.release.rc}.`);
  return parts.join(' ');
}

function hubAria(hub: HubView): string {
  return `${hub.title}. Свободно памяти ${hub.ramFreeGB ?? '—'} из ${hub.ramTotalGB ?? '—'} ГБ, процессор ${hub.cpu ?? '—'}%. В итерации ${hub.counts.working ?? '—'}, ждут ${hub.counts.idle ?? '—'}, остановлены ${hub.counts.stopped ?? '—'}.`;
}

export function buildNodes(view: GalaxyView, defaults: Record<string, XY>, layout: SavedLayout): GalaxyFlowNode[] {
  const hidden = effectiveHidden(view, layout.hidden);
  const pinned = new Set(layout.pinned);
  const position = (id: string): XY => layout.positions[id] ?? defaults[id] ?? { x: 0, y: 0 };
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
      data: { hub: view.hub, pinned: pinned.has('hub') },
    },
  ];
  for (const project of view.projects) {
    nodes.push({
      ...common(project.id),
      type: 'project',
      width: SIZE.project.w,
      height: SIZE.project.h,
      ariaLabel: projectAria(project),
      data: { project, pinned: pinned.has(project.id) },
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

export function buildEdges(view: GalaxyView, layout: SavedLayout, theme: Theme): GalaxyFlowEdge[] {
  const hidden = effectiveHidden(view, layout.hidden);
  const colors = EDGE_COLORS[theme];
  const lanes = new Map(view.lanes.map((l) => [l.id, l]));
  const names = new Map<string, string>([['hub', view.hub.title], ...view.projects.map((p): [string, string] => [p.id, p.name])]);

  const make = (source: string, target: string, sourceHandle: string, targetHandle: string, offset: number): GalaxyFlowEdge => {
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
      data: { active, muted, offset },
      hidden: hidden.has(source) || hidden.has(target),
      selectable: false,
      focusable: false,
      deletable: false,
      reconnectable: false,
      markerEnd: { type: MarkerType.ArrowClosed, width: 13, height: 13, color },
      ariaLabel: `${names.get(source) ?? source} → ${targetName}${active ? ' (идёт итерация)' : ''}`,
    };
  };

  const edges: GalaxyFlowEdge[] = [];
  for (const project of view.projects) edges.push(make('hub', project.id, 'out-bottom', 'in-top', 18));
  view.hub.laneIds.forEach((laneId, i) => {
    const right = i % 2 === 0;
    edges.push(make('hub', laneId, right ? 'out-right' : 'out-left', right ? 'in-left' : 'in-right', 18));
  });
  for (const project of view.projects) {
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
