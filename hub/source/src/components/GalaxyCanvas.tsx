import { useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent, type MouseEvent } from 'react';
import {
  Background,
  BackgroundVariant,
  Controls,
  MiniMap,
  Panel,
  ReactFlow,
  applyNodeChanges,
  useNodesInitialized,
  useReactFlow,
  type AriaLabelConfig,
  type EdgeTypes,
  type FitViewOptions,
  type NodeChange,
  type NodeTypes,
} from '@xyflow/react';
import type { GalaxyView } from '../adapter/types';
import { computeLayout, type XY } from '../layout/galaxyLayout';
import type { SavedLayout, Theme } from '../persistence/layoutStore';
import { FlowEdge } from './edges/FlowEdge';
import { buildEdges, buildNodes, mergeNodes, type GalaxyFlowNode } from './graph';
import { Legend } from './Legend';
import { GroundCrew } from './GroundCrew';
import { HubNode } from './nodes/HubNode';
import { BuildingNode } from './nodes/BuildingNode';
import { LaneNode } from './nodes/LaneNode';
import { ProjectNode } from './nodes/ProjectNode';

const nodeTypes: NodeTypes = { hub: HubNode, project: ProjectNode, building: BuildingNode, lane: LaneNode };
const edgeTypes: EdgeTypes = { flow: FlowEdge };

export const FIT_VIEW: FitViewOptions = { padding: { top: '26px', right: '26px', bottom: '26px', left: '26px' }, maxZoom: 1.1 };

const ARIA_RU: Partial<AriaLabelConfig> = {
  'node.a11yDescription.default':
    'Enter — открыть подробности. Shift+F10 или клавиша меню — контекстное меню. Карта только для просмотра.',
  'node.a11yDescription.keyboardDisabled':
    'Enter — открыть подробности. Shift+F10 или клавиша меню — контекстное меню. Стрелки двигают выбранную карточку.',
  'node.a11yDescription.ariaLiveMessage': ({ x, y }) => `Карточка сдвинута, позиция ${x}, ${y}.`,
  'edge.a11yDescription.default': 'Связь только для просмотра.',
  'controls.ariaLabel': 'Масштаб карты',
  'controls.zoomIn.ariaLabel': 'Приблизить',
  'controls.zoomOut.ariaLabel': 'Отдалить',
  'controls.fitView.ariaLabel': 'Вписать карту',
  'controls.interactive.ariaLabel': 'Блокировка карты',
  'minimap.ariaLabel': 'Мини-карта',
  'handle.ariaLabel': 'Точка связи',
};

const MINIMAP_COLORS: Record<Theme, Record<string, string>> = {
  light: {
    hub: '#D6C4A5',
    project: '#CFC9BE',
    working: '#49B588',
    idle: '#BDB9B1',
    paused: '#DCAE45',
    limit: '#A893DC',
    help: '#E3645E',
    off: '#D9D6D0',
    nodata: '#E4E1DB',
  },
  dark: {
    hub: '#D6C4A5',
    project: '#5A5751',
    working: '#49B588',
    idle: '#6E6B66',
    paused: '#DCAE45',
    limit: '#A893DC',
    help: '#E3645E',
    off: '#3F3E3B',
    nodata: '#353535',
  },
};

/** Screen rectangle of the card the menu belongs to. */
export interface AnchorRect {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

export interface MenuRequest {
  id: string;
  x: number;
  y: number;
  viaKeyboard: boolean;
  anchor: AnchorRect | null;
}

function rectOf(el: Element | null | undefined): AnchorRect | null {
  if (!el) return null;
  const r = el.getBoundingClientRect();
  return { left: r.left, top: r.top, right: r.right, bottom: r.bottom };
}

interface GalaxyCanvasProps {
  view: GalaxyView;
  live: boolean;
  /** Node shown in the inspector; the map pans so it is not hidden under the panel. */
  inspectedId: string | null;
  /** Node highlighted on the map. */
  selectedId: string | null;
  locatedLaneId: string | null;
  theme: Theme;
  layout: SavedLayout;
  onLayoutChange: (next: SavedLayout) => void;
  fitRequest: number;
  reducedMotion: boolean;
  crewActivity: boolean;
  crewAnimation: boolean;
  crewExpressive: boolean;
  pulseTargets: ReadonlySet<string>;
  legendOpen: boolean;
  onLegendToggle: (open: boolean) => void;
  onOpen: (id: string) => void;
  onMenu: (request: MenuRequest) => void;
  onDismissMenu: () => void;
  onPaneClick: () => void;
}

export function GalaxyCanvas({
  view,
  live,
  inspectedId,
  selectedId,
  locatedLaneId,
  theme,
  layout,
  onLayoutChange,
  fitRequest,
  reducedMotion,
  crewActivity,
  crewAnimation,
  crewExpressive,
  pulseTargets,
  legendOpen,
  onLegendToggle,
  onOpen,
  onMenu,
  onDismissMenu,
  onPaneClick,
}: GalaxyCanvasProps) {
  const { fitView, getInternalNode, getNode, getViewport, setViewport, viewportInitialized } = useReactFlow<GalaxyFlowNode>();
  const nodesInitialized = useNodesInitialized();
  const wrapperRef = useRef<HTMLDivElement>(null);
  const initialFit = useRef(locatedLaneId === null);
  const focusedLane = useRef<string | null>(null);
  const [compact, setCompact] = useState(() => window.innerWidth < 720);
  useEffect(() => {
    const canvas = wrapperRef.current;
    if (!canvas || typeof ResizeObserver !== 'function') return;
    const observer = new ResizeObserver(([entry]) => setCompact(entry.contentRect.width < 720));
    observer.observe(canvas);
    return () => observer.disconnect();
  }, []);
  const [expanded, setExpanded] = useState<ReadonlySet<string>>(() => {
    const lane = view.lanes.find(item => item.id === locatedLaneId);
    return new Set(lane ? [lane.parentId] : []);
  });
  const onToggleTeam = useCallback((id: string) => {
    setExpanded(previous => {
      const next = new Set(previous);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }, []);
  const defaults = useMemo(() => computeLayout(view, expanded, compact), [view, expanded, compact]);
  const [nodes, setNodes] = useState<GalaxyFlowNode[]>(() => buildNodes(view, defaults, layout, expanded, onToggleTeam));
  const defaultsRef = useRef(defaults);
  defaultsRef.current = defaults;
  const layoutRef = useRef(layout);
  layoutRef.current = layout;
  const keyboardMenuAt = useRef(0);

  // Fresh data or a layout change: rebuild nodes but keep measurements, selection and drags.
  useEffect(() => {
    setNodes((previous) => mergeNodes(previous, buildNodes(view, defaults, layout, expanded, onToggleTeam)));
  }, [view, defaults, layout, expanded, onToggleTeam]);

  const edges = useMemo(() => buildEdges(view, layout, theme, expanded, pulseTargets), [view, layout, theme, expanded, pulseTargets]);

  // Keep the highlighted card aligned with the current inspector, menu, or locator.
  useEffect(() => {
    setNodes((current) =>
      current.map((n) => (!!n.selected === (n.id === selectedId) ? n : ({ ...n, selected: n.id === selectedId } as GalaxyFlowNode))),
    );
  }, [selectedId]);

  useEffect(() => {
    if (!locatedLaneId || focusedLane.current === locatedLaneId || !nodesInitialized || !viewportInitialized) return;
    const node = getNode(locatedLaneId);
    if (!node || node.hidden) return;
    let canceled = false;
    void fitView({ ...FIT_VIEW, nodes: [{ id: locatedLaneId }], duration: reducedMotion ? 0 : 280 }).then(fitted => {
      if (canceled || !fitted) return;
      focusedLane.current = locatedLaneId;
      wrapperRef.current?.querySelector<HTMLElement>('.react-flow__node[data-id="' + CSS.escape(locatedLaneId) + '"]')?.focus({ preventScroll: true });
    });
    return () => { canceled = true; };
  }, [locatedLaneId, nodesInitialized, viewportInitialized, getNode, fitView, reducedMotion]);

  const lastCompact = useRef(compact);
  const lastFitRequest = useRef(0);
  useEffect(() => {
    const resized = lastCompact.current !== compact;
    const requested = lastFitRequest.current !== fitRequest;
    lastCompact.current = compact;
    lastFitRequest.current = fitRequest;
    if (locatedLaneId || (!requested && !resized)) return undefined;
    const timer = window.setTimeout(() => {
      void fitView({ ...FIT_VIEW, duration: reducedMotion ? 0 : 280 });
    }, 0);
    return () => window.clearTimeout(timer);
  }, [fitRequest, fitView, reducedMotion, compact, locatedLaneId]);

  useEffect(() => {
    if (!inspectedId) return;
    const node = getInternalNode(inspectedId);
    const box = wrapperRef.current?.getBoundingClientRect();
    if (!node || !box) return;
    const panel = Math.min(420, box.width - 24) + 24;
    const { x, y, zoom } = getViewport();
    const left = node.internals.positionAbsolute.x * zoom + x;
    const right = left + (node.measured.width ?? 0) * zoom;
    const limit = box.width - panel - 16;
    if (right <= limit) return;
    const shift = Math.min(right - limit, Math.max(0, left - 16));
    if (shift > 0) void setViewport({ x: x - shift, y, zoom }, { duration: reducedMotion ? 0 : 220 });
  }, [inspectedId, getInternalNode, getViewport, setViewport, reducedMotion]);

  const onNodesChange = useCallback(
    (changes: NodeChange<GalaxyFlowNode>[]) => {
      // Read-only map: structural changes are ignored; only view state (position, size, selection) applies.
      const safe = changes.filter((c) => c.type === 'position' || c.type === 'dimensions' || c.type === 'select');
      if (!safe.length) return;
      setNodes((current) => applyNodeChanges(safe, current));
      // A finished drag or a keyboard move arrives as a position change with dragging=false.
      const current = layoutRef.current;
      const moved: Record<string, XY> = {};
      for (const change of safe) {
        if (change.type !== 'position' || !change.position || change.dragging) continue;
        const next = { x: Math.round(change.position.x), y: Math.round(change.position.y) };
        const base = current.positions[change.id] ?? defaultsRef.current[change.id];
        if (!base || base.x !== next.x || base.y !== next.y) moved[change.id] = next;
      }
      if (Object.keys(moved).length) onLayoutChange({ ...current, positions: { ...current.positions, ...moved } });
    },
    [onLayoutChange],
  );

  const openNodeDetails = useCallback((node: GalaxyFlowNode) => {
    onOpen(node.type === 'building' ? node.data.project.id : node.id);
  }, [onOpen]);

  const onNodeClick = useCallback((event: MouseEvent, node: GalaxyFlowNode) => {
    if ((event.target as HTMLElement).closest('.nodrag')) return;
    if (node.type === 'project' && node.data.project.laneIds.length) {
      onPaneClick();
      onToggleTeam(node.id);
      return;
    }
    openNodeDetails(node);
  }, [onPaneClick, onToggleTeam, openNodeDetails]);

  const onNodeContextMenu = useCallback(
    (event: MouseEvent, node: GalaxyFlowNode) => {
      if ((event.target as HTMLElement).closest('.nodrag')) return;
      event.preventDefault();
      // A keyboard-opened menu also produces a native contextmenu event: keep the first one.
      if (Date.now() - keyboardMenuAt.current < 600) return;
      const anchor = rectOf((event.target as HTMLElement).closest('.react-flow__node'));
      const viaKeyboard = event.clientX === 0 && event.clientY === 0;
      if (viaKeyboard) {
        onMenu({ id: node.id, x: (anchor?.left ?? 0) + 24, y: (anchor?.top ?? 0) + 24, viaKeyboard: true, anchor });
        return;
      }
      onMenu({ id: node.id, x: event.clientX, y: event.clientY, viaKeyboard: false, anchor });
    },
    [onMenu],
  );

  const onKeyDown = useCallback(
    (event: KeyboardEvent<HTMLDivElement>) => {
      const target = event.target as HTMLElement;
      if (target.closest('.nodrag')) return;
      const el = target.closest<HTMLElement>('.react-flow__node');
      const id = el?.dataset.id;
      if (!el || !id) return;
      if (event.key === 'Enter' && !event.repeat) {
        const node = getNode(id);
        if (node) openNodeDetails(node);
      } else if (event.key === 'ContextMenu' || (event.shiftKey && event.key === 'F10')) {
        event.preventDefault();
        keyboardMenuAt.current = Date.now();
        const anchor = rectOf(el);
        onMenu({ id, x: (anchor?.left ?? 0) + 24, y: (anchor?.top ?? 0) + 24, viaKeyboard: true, anchor });
      }
    },
    [getNode, onMenu, openNodeDetails],
  );

  const minimapColor = useCallback(
    (node: GalaxyFlowNode) => {
      const palette = MINIMAP_COLORS[theme];
      if (node.type === 'hub') return palette.hub;
      if (node.type === 'project' || node.type === 'building') return palette.project;
      return palette[node.data.lane.status.key] ?? palette.idle;
    },
    [theme],
  );

  return (
    <div className="gx-canvas" ref={wrapperRef} onKeyDown={onKeyDown}>
      <ReactFlow<GalaxyFlowNode>
        nodes={nodes}
        edges={edges}
        nodeTypes={nodeTypes}
        edgeTypes={edgeTypes}
        onNodesChange={onNodesChange}
        onNodeClick={onNodeClick}
        onNodeContextMenu={onNodeContextMenu}
        onPaneClick={onPaneClick}
        onPaneContextMenu={(event) => {
          event.preventDefault();
          onDismissMenu();
        }}
        onMoveStart={onDismissMenu}
        nodesConnectable={false}
        edgesFocusable={false}
        edgesReconnectable={false}
        elementsSelectable
        nodesFocusable
        deleteKeyCode={null}
        selectionKeyCode={null}
        multiSelectionKeyCode={null}
        selectionOnDrag={false}
        zoomOnDoubleClick={false}
        nodeDragThreshold={2}
        fitView={initialFit.current}
        fitViewOptions={FIT_VIEW}
        minZoom={0.3}
        maxZoom={1.75}
        colorMode={theme}
        proOptions={{ hideAttribution: true }}
        ariaLabelConfig={ARIA_RU}
      >
        <Background variant={BackgroundVariant.Dots} gap={22} size={1.3} className="gx-dots" />
        <GroundCrew nodes={nodes} view={view} live={live} activity={crewActivity} animated={crewAnimation && !reducedMotion} expressive={crewExpressive} />
        <MiniMap<GalaxyFlowNode>
          position="bottom-right"
          pannable
          zoomable
          nodeColor={minimapColor}
          nodeStrokeWidth={0}
          nodeBorderRadius={8}
          className="gx-minimap"
          style={{ width: 176, height: 116 }}
          ariaLabel="Мини-карта"
        />
        <Controls position="bottom-right" showInteractive={false} orientation="horizontal" className="gx-controls" fitViewOptions={FIT_VIEW} />
        <Panel position="bottom-left" className="gx-legend-panel">
          <Legend open={legendOpen} onToggle={onLegendToggle} />
        </Panel>
      </ReactFlow>
    </div>
  );
}
