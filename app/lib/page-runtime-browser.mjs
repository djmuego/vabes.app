/** Browser-side runtime helpers embedded into index.html (AUD-04B). */
import { createSessionFetchWrapper } from './page-session-token.mjs';
import { decideReload } from './page-reload-policy.mjs';

export function installPageSessionFetch(win, { getToken, setToken, fetchFn = win.fetch.bind(win) } = {}) {
  const wrapped = createSessionFetchWrapper({
    fetchFn,
    getToken,
    setToken,
  });
  win.fetch = wrapped;
  return wrapped;
}

export function runtimeStatusSnapshot(state) {
  return {
    version: state?.version,
    started: state?.started,
    clientBuild: state?.runtime?.clientBuild || state?.clientBuild,
    restartPending: state?.runtime?.restartPending || state?.restartPending,
    nodeOutdated: !!(state?.runtime?.nodeOutdated ?? state?.nodeOutdated),
  };
}

export function collectReloadSignals(win, doc) {
  const busy = !!win.VABES_RECOVERY_BUSY;
  const draft = !!doc.querySelector('[data-chat-compose]:not(:empty), #chatsInput:not(:empty), textarea:focus');
  const terminalFocus = !!doc.querySelector('.terminal-pane:focus-within, [data-terminal-focus="1"]');
  const idleMs = Math.max(0, Date.now() - (win.__VABES_LAST_KEY_MS || Date.now()));
  return { busy, draft, terminalFocus, idleMs };
}

export function applyStatusTransition({
  previous,
  next,
  signals,
  onResync,
  onBar,
  onReload,
}) {
  const snap = runtimeStatusSnapshot(next);
  const startedChanged = !!(previous && snap.started != null && previous.s !== snap.started);
  const buildChanged = !!(previous && snap.clientBuild && previous.b && previous.b !== snap.clientBuild);
  const decision = decideReload({
    startedChanged,
    buildChanged,
    ...signals,
  });
  if (decision.action === 'reload') {
    onReload?.(decision);
    return decision;
  }
  if (decision.action === 'bar') {
    onBar?.(decision, snap);
    return decision;
  }
  if (decision.action === 'resync') {
    onResync?.(decision);
    return decision;
  }
  return decision;
}

export { createSessionFetchWrapper, decideReload };