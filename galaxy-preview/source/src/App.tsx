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
import { useStatusSource } from './live/useStatusSource';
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

function Shell() {
  const { data, source } = useStatusSource(EMBEDDED_SNAPSHOT);
  // Relative times are counted from the data's own moment (snapshot or fetch), never a ticking clock.
  const [openedAt] = useState(() => Date.now());
  const now = source.mode === 'snapshot' ? (source.at ?? openedAt) : source.at;
  const view = useMemo(() => buildGalaxyView(data, { now }), [data, now]);
  const sourceLabel = source.mode === 'snapshot' ? `снимок ${fmtTime(source.at)}` : `данные ${fmtTimeSeconds(source.at)}`;

  const { fitView } = useReactFlow();
  const reducedMotion = usePrefersReducedMotion();
  const [prefs, setPrefs] = useState<Prefs>(loadPrefs);
  const [layout, setLayout] = useState<SavedLayout>(loadLayout);
  const [viewMode, setViewMode] = useState<ViewMode>('map');
  const [inspector, setInspector] = useState<{ id: string; tab: InspectorTab } | null>(null);
  const [menu, setMenu] = useState<MenuRequest | null>(null);
  const [fitRequest, setFitRequest] = useState(0);
  const returnFocus = useRef<HTMLElement | null>(null);

  useEffect(() => {
    document.documentElement.dataset.theme = prefs.theme;
    savePrefs(prefs);
  }, [prefs]);

  const updateLayout = useCallback((next: SavedLayout) => {
    setLayout(next);
    saveLayout(next);
  }, []);

  const open = useCallback((id: string, tab: InspectorTab = 'overview') => {
    if (!returnFocus.current && document.activeElement instanceof HTMLElement && document.activeElement !== document.body) {
      returnFocus.current = document.activeElement;
    }
    setMenu(null);
    setInspector({ id, tab });
  }, []);

  const closeInspector = useCallback(() => {
    setInspector(null);
    const target = returnFocus.current;
    returnFocus.current = null;
    if (target && target.isConnected) target.focus({ preventScroll: true });
  }, []);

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
    setFitRequest((n) => n + 1);
  }, []);

  const fit = useCallback(() => {
    void fitView({ ...FIT_VIEW, duration: reducedMotion ? 0 : 280 });
  }, [fitView, reducedMotion]);

  const titleOf = (id: string): string => {
    if (id === 'hub') return view.hub.title;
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
    <div className="gx-app">
      <Toolbar
        source={source}
        viewMode={viewMode}
        onViewMode={(mode) => {
          setMenu(null);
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
            inspectedId={inspector?.id ?? null}
            selectedId={menu?.id ?? inspector?.id ?? null}
            theme={prefs.theme}
            layout={layout}
            onLayoutChange={updateLayout}
            fitRequest={fitRequest}
            reducedMotion={reducedMotion}
            legendOpen={prefs.legendOpen}
            onLegendToggle={(legendOpen) => setPrefs((p) => ({ ...p, legendOpen }))}
            onOpen={open}
            onMenu={setMenu}
            onDismissMenu={() => setMenu(null)}
            onPaneClick={() => {
              setMenu(null);
              if (inspector) closeInspector();
            }}
          />
        ) : (
          <ListView view={view} onOpen={open} />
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
      <footer className="gx-footer">Предпросмотр. Старая главная не тронута. Данные только читаются.</footer>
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
            open(menu.id, 'overview');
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
