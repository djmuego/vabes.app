import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ReactFlowProvider, useReactFlow } from '@xyflow/react';
import { buildGalaxyView } from './adapter/statusAdapter';
import type { RawStatus } from './adapter/types';
import { ContextMenu } from './components/ContextMenu';
import { FIT_VIEW, GalaxyCanvas, type MenuRequest } from './components/GalaxyCanvas';
import { Inspector, type InspectorTab } from './components/Inspector';
import { ListView } from './components/ListView';
import { Toolbar, type ViewMode } from './components/Toolbar';
import snapshotJson from './data/snapshot.json';
import { fmtTime, fmtTimeSeconds } from './format';
import { buildingNodeId } from './layout/galaxyLayout';
import { useStatusSource } from './live/useStatusSource';
import { observeCitySystemVoice } from './live/citySystemVoice';
import {
  clearLayout,
  loadLayout,
  loadPrefs,
  saveLayout,
  savePrefs,
  type Prefs,
  type SavedLayout,
} from './persistence/layoutStore';

const EMPTY_LAYOUT: SavedLayout = { v: 1, positions: {}, pinned: [], hidden: [] };

/** Real board snapshot (GET /api/status, 03.11.2026 04:07 +07), embedded verbatim. */
const EMBEDDED_SNAPSHOT = snapshotJson as unknown as RawStatus;

function nodeElement(id: string): HTMLElement | null {
  return document.querySelector<HTMLElement>(`.react-flow__node[data-id="${CSS.escape(id)}"]`);
}

function usePrefersReducedMotion(): boolean {
  const query = '(prefers-reduced-motion: reduce)';
  const [reduced, setReduced] = useState(() => typeof window.matchMedia === 'function' && window.matchMedia(query).matches);
  useEffect(() => {
    if (typeof window.matchMedia !== 'function') return undefined;
    const mql = window.matchMedia(query);
    const onChange = () => setReduced(mql.matches);
    mql.addEventListener('change', onChange);
    return () => mql.removeEventListener('change', onChange);
  }, []);
  return reduced;
}

const HUB_PRESENTATION_KEY = 'vabes.hub.presentation.v1';
function readHubPresentation() {
  try {
    const saved = JSON.parse(localStorage.getItem(HUB_PRESENTATION_KEY) || '{}') as Record<string, unknown> | null;
    return { activity: saved?.activity !== false, animated: saved?.animation !== false, expressive: saved?.pattern === 'expressive' };
  } catch {
    return { activity: true, animated: true, expressive: false };
  }
}

function Shell() {
  const { data, source } = useStatusSource(EMBEDDED_SNAPSHOT);
  // Relative times are counted from the data's own moment (snapshot or fetch), never a ticking clock.
  const [openedAt] = useState(() => Date.now());
  const now = source.mode === 'snapshot' ? (source.at ?? openedAt) : source.at;
  const [projectKey] = useState(() => new URLSearchParams(window.location.search).get('project') || undefined);
  useEffect(() => {
    observeCitySystemVoice(source.mode === 'live' ? data : null, projectKey);
  }, [data, projectKey, source.mode]);
  useEffect(() => () => observeCitySystemVoice(null), []);
  const view = useMemo(() => buildGalaxyView(data, { now, projectKey }), [data, now, projectKey]);
  const sourceLabel = source.mode === 'snapshot' ? `снимок ${fmtTime(source.at)}` : `данные ${fmtTimeSeconds(source.at)}`;

  const { fitView } = useReactFlow();
  const reducedMotion = usePrefersReducedMotion();
  const [hubPresentation, setHubPresentation] = useState(readHubPresentation);
  const [prefs, setPrefs] = useState<Prefs>(loadPrefs);
  const [layout, setLayout] = useState<SavedLayout>(loadLayout);
  const [viewMode, setViewMode] = useState<ViewMode>('map');
  const [locatedLaneId, setLocatedLaneId] = useState<string | null>(null);
  const [inspector, setInspector] = useState<{ id: string; tab: InspectorTab } | null>(null);
  const [menu, setMenu] = useState<MenuRequest | null>(null);
  const [fitRequest, setFitRequest] = useState(0);
  const fittedLiveMap = useRef(false);
  useEffect(() => {
    if (source.mode !== 'live' || fittedLiveMap.current) return;
    fittedLiveMap.current = true;
    setFitRequest(request => request + 1);
  }, [source.mode]);
  const returnFocus = useRef<HTMLElement | null>(null);
  const lastLaneFacts = useRef<Map<string, string> | null>(null);
  const lastFactsSourceMode = useRef(source.mode);
  const [pulseTargets, setPulseTargets] = useState<ReadonlySet<string>>(() => new Set());

  useEffect(() => {
    const facts = new Map(view.lanes.map((lane) => [lane.id, `${lane.status.key}|${lane.last?.at ?? ''}|${lane.last?.type ?? ''}|${lane.last?.item ?? ''}`]));
    const previous = lastLaneFacts.current;
    const previousMode = lastFactsSourceMode.current;
    lastLaneFacts.current = facts;
    lastFactsSourceMode.current = source.mode;
    if (source.mode !== 'live' || previousMode !== 'live' || !previous) return undefined;
    const changed = new Set([...facts].filter(([id, signature]) => previous.has(id) && previous.get(id) !== signature).map(([id]) => id));
    if (!changed.size) return undefined;
    setPulseTargets(changed);
    const timer = window.setTimeout(() => setPulseTargets(new Set()), 1200);
    return () => window.clearTimeout(timer);
  }, [view, source.mode]);

  useEffect(() => {
    document.documentElement.dataset.theme = prefs.theme;
    savePrefs(prefs);
  }, [prefs]);

  useEffect(() => {
    const onStorage = (event: StorageEvent) => {
      if (event.key === HUB_PRESENTATION_KEY || event.key === null) setHubPresentation(readHubPresentation());
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  useEffect(() => {
    document.documentElement.dataset.hubActivity = hubPresentation.activity ? 'on' : 'off';
    document.documentElement.dataset.hubAnimation = hubPresentation.animated ? 'on' : 'off';
    document.documentElement.dataset.hubPattern = hubPresentation.expressive ? 'expressive' : 'calm';
  }, [hubPresentation]);

  useEffect(() => {
    if (window.parent === window) return undefined;
    let pending: AbortController | null = null;
    const onMessage = (event: MessageEvent) => {
      if (event.origin !== window.location.origin || event.source !== window.parent || event.data?.type !== 'vabes:browser-pick-start') return;
      pending?.abort();
      pending = new AbortController();
      document.addEventListener('click', (click) => {
        click.preventDefault();
        click.stopImmediatePropagation();
        const target = click.target;
        if (!(target instanceof Element)) return;
        const steps: string[] = [];
        let node: Element | null = target;
        while (node && node !== document.body && steps.length < 5) {
          if (node.id) { steps.unshift(`#${CSS.escape(node.id)}`); break; }
          const tag = node.tagName.toLowerCase();
          const siblings = [...(node.parentElement?.children ?? [])].filter((item) => item.tagName === node?.tagName);
          steps.unshift(`${tag}${siblings.length > 1 ? `:nth-of-type(${siblings.indexOf(node) + 1})` : ''}`);
          node = node.parentElement;
        }
        window.parent.postMessage({
          type: 'vabes:browser-pick-result',
          url: window.location.href,
          selector: steps.join(' > '),
          text: String(target.textContent ?? '').trim().replace(/\s+/g, ' ').slice(0, 120),
        }, event.origin);
        pending = null;
      }, { once: true, capture: true, signal: pending.signal });
    };
    window.addEventListener('message', onMessage);
    return () => { pending?.abort(); window.removeEventListener('message', onMessage); };
  }, []);

  const updateLayout = useCallback((next: SavedLayout) => {
    setLayout(next);
    saveLayout(next);
  }, []);

  const open = useCallback((id: string, tab: InspectorTab = 'overview') => {
    if (!returnFocus.current && document.activeElement instanceof HTMLElement && document.activeElement !== document.body) {
      returnFocus.current = document.activeElement;
    }
    setMenu(null);
    setLocatedLaneId(null);
    setInspector({ id, tab });
  }, []);

  const closeInspector = useCallback(() => {
    setInspector(null);
    const target = returnFocus.current;
    returnFocus.current = null;
    if (target && target.isConnected) target.focus({ preventScroll: true });
  }, []);

  const locateLane = useCallback((id: string) => {
    closeInspector();
    setMenu(null);
    setLocatedLaneId(id);
    setViewMode('map');
  }, [closeInspector]);

  useEffect(() => {
    if (!locatedLaneId) return;
    const lane = view.lanes.find(item => item.id === locatedLaneId);
    if (!lane || layout.hidden.includes(lane.id) || layout.hidden.includes(lane.parentId)) setLocatedLaneId(null);
  }, [locatedLaneId, view.lanes, layout.hidden]);

  const closeMenu = useCallback(
    (restoreFocus = false) => {
      const id = menu?.id;
      setMenu(null);
      if (restoreFocus && id) nodeElement(id)?.focus({ preventScroll: true });
    },
    [menu],
  );

  // Esc closes the inspector (the menu handles its own Esc first).
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || menu || !inspector) return;
      closeInspector();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [menu, inspector, closeInspector]);

  // Fresh data may drop a lane: close an inspector that no longer has a target.
  useEffect(() => {
    if (!inspector) return;
    const exists = inspector.id === 'hub' || view.projects.some((p) => p.id === inspector.id) || view.lanes.some((l) => l.id === inspector.id);
    if (!exists) setInspector(null);
  }, [view, inspector]);

  const resetLayout = useCallback(() => {
    clearLayout();
    setLayout(EMPTY_LAYOUT);
    setMenu(null);
    setLocatedLaneId(null);
    setFitRequest((n) => n + 1);
  }, []);

  const fit = useCallback(() => {
    setLocatedLaneId(null);
    void fitView({ ...FIT_VIEW, duration: reducedMotion ? 0 : 280 });
  }, [fitView, reducedMotion]);

  const projectAtSite = (id: string) => view.projects.find(p => buildingNodeId(p.key) === id);
  const titleOf = (id: string): string => {
    if (id === 'hub') return view.hub.title;
    const project = projectAtSite(id);
    if (project) return 'Стройплощадка · ' + project.name;
    return view.projects.find((p) => p.id === id)?.name ?? view.lanes.find((l) => l.id === id)?.title ?? id;
  };

  const togglePin = (id: string) => {
    const pinned = layout.pinned.includes(id) ? layout.pinned.filter((p) => p !== id) : [...layout.pinned, id];
    updateLayout({ ...layout, pinned });
  };
  const hide = (id: string) => {
    if (!layout.hidden.includes(id)) updateLayout({ ...layout, hidden: [...layout.hidden, id] });
    if (inspector?.id === id) setInspector(null);
  };

  return (
    <div className="gx-app" data-galaxy-project={projectKey}>
      <Toolbar
        source={source}
        viewMode={viewMode}
        onViewMode={(mode) => {
          setMenu(null);
          setLocatedLaneId(null);
          setViewMode(mode);
        }}
        theme={prefs.theme}
        onTheme={(theme) => setPrefs((p) => ({ ...p, theme }))}
        onFit={fit}
        onReset={resetLayout}
        hiddenCount={layout.hidden.length}
        onShowHidden={() => updateLayout({ ...layout, hidden: [] })}
      />
      <main className="gx-main">
        {viewMode === 'map' ? (
          <GalaxyCanvas
            view={view}
            live={source.mode === 'live'}
            pulseTargets={pulseTargets}
            inspectedId={inspector?.id ?? null}
            selectedId={menu?.id ?? inspector?.id ?? locatedLaneId}
            locatedLaneId={locatedLaneId}
            theme={prefs.theme}
            layout={layout}
            onLayoutChange={updateLayout}
            fitRequest={fitRequest}
            reducedMotion={reducedMotion}
            crewActivity={hubPresentation.activity}
            crewAnimation={hubPresentation.animated}
            crewExpressive={hubPresentation.expressive}
            legendOpen={prefs.legendOpen}
            onLegendToggle={(legendOpen) => setPrefs((p) => ({ ...p, legendOpen }))}
            onOpen={open}
            onMenu={setMenu}
            onDismissMenu={() => setMenu(null)}
            onPaneClick={() => {
              setMenu(null);
              setLocatedLaneId(null);
              if (inspector) closeInspector();
            }}
          />
        ) : (
          <ListView view={view} onOpen={open} onLocate={locateLane} hiddenIds={layout.hidden} />
        )}
        {inspector ? (
          <Inspector
            view={view}
            targetId={inspector.id}
            tab={inspector.tab}
            sourceLabel={sourceLabel}
            onTab={(tab) => setInspector((cur) => (cur ? { ...cur, tab } : cur))}
            onClose={closeInspector}
            onOpen={(id) => open(id)}
          />
        ) : null}
      </main>
      <footer className="gx-footer">Хаб · данные только читаются с табло.</footer>
      {menu ? (
        <ContextMenu
          key={`${menu.id}-${menu.x}-${menu.y}`}
          x={menu.x}
          y={menu.y}
          anchor={menu.anchor}
          title={titleOf(menu.id)}
          isLane={menu.id.startsWith('lane:')}
          pinned={layout.pinned.includes(menu.id)}
          onClose={closeMenu}
          onDetails={() => {
            returnFocus.current = nodeElement(menu.id);
            open(projectAtSite(menu.id)?.id ?? menu.id, 'overview');
          }}
          onTerminal={() => {
            returnFocus.current = nodeElement(menu.id);
            open(menu.id, 'terminal');
          }}
          onTogglePin={() => {
            togglePin(menu.id);
            closeMenu(true);
          }}
          onHide={() => {
            hide(menu.id);
            setMenu(null);
          }}
        />
      ) : null}
    </div>
  );
}

export function App() {
  return (
    <ReactFlowProvider>
      <Shell />
    </ReactFlowProvider>
  );
}
