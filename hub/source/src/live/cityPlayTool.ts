/** Purely local map play. This module never submits work or changes executor state. */
export const CITY_PLAY_ACTIONS = {
  whipCrack: 'Щёлкнуть кнутом',
  snowball: 'Бросить снежок',
  shareGingerbread: 'Угостить пряником',
  highfive: 'Дать пять',
  dance: 'Потанцевать вместе',
} as const;
export type CrewPrompt = keyof typeof CITY_PLAY_ACTIONS;
export type CrewTarget = { id: string; label: string; kind: 'project' | 'hero' };
export type CityPlayToolMode = CrewPrompt | 'cursorWhip';

export function cityPlayTarget(targets: readonly CrewTarget[], heroId?: string, nodeId?: string): CrewTarget | undefined {
  if (heroId) return targets.find(target => target.kind === 'hero' && target.id === heroId);
  if (!nodeId) return undefined;
  const projectId = nodeId.startsWith('building:') ? 'project:' + nodeId.slice('building:'.length) : nodeId;
  return targets.find(target => target.kind === 'project' && target.id === projectId);
}

export function randomCityPlayTarget(targets: readonly CrewTarget[], random = Math.random): CrewTarget | undefined {
  if (!targets.length) return undefined;
  const value = random();
  const index = Number.isFinite(value) ? Math.max(0, Math.min(targets.length - 1, Math.floor(value * targets.length))) : 0;
  return targets[index];
}

let activePlay: { stop: () => void } | null = null;

export function stopCityPlayTool() { activePlay?.stop(); }
export function isCityPlayToolActive() { return activePlay !== null; }

/** The selected actor remains the source; the owner points at the destination on the current map. */
export function startCityPlayTool(options: {
  source: HTMLElement;
  heroName: string;
  mode: CityPlayToolMode;
  getTargets: () => readonly CrewTarget[];
  onScene: (action: CrewPrompt, target: CrewTarget) => string;
  onFeedback: (message: string) => void;
  onStopped?: () => void;
}): boolean {
  stopCityPlayTool();
  const map = options.source.closest<HTMLElement>('.react-flow');
  if (!map || !map.isConnected || document.hidden) return false;
  const timers = new Set<number>();
  const effects = new Set<Element>();
  const status = document.createElement('div');
  status.className = 'gx-city-play-status nodrag nopan';
  status.setAttribute('role', 'status');
  status.setAttribute('aria-live', 'polite');
  const label = document.createElement('span');
  const cancel = document.createElement('button');
  cancel.type = 'button';
  cancel.textContent = 'Отмена · Esc';
  label.textContent = options.mode === 'cursorWhip'
    ? 'Кнут в курсоре · нажмите на карту'
    : `${options.heroName} · ${CITY_PLAY_ACTIONS[options.mode]} · выберите героя или проект`;
  status.append(label, cancel);
  map.append(status);
  map.dataset.cityPlayTool = options.mode === 'shareGingerbread' ? 'gingerbread' : options.mode === 'cursorWhip' || options.mode === 'whipCrack' ? 'whip' : 'target';
  let stopped = false;
  let down: { pointer: number; x: number; y: number } | undefined;
  let lastEffect = -Infinity;
  let suppressClick: { x: number; y: number } | undefined;
  let clickTimer = 0;
  const own = { stop };
  activePlay = own;

  function stop() {
    if (stopped) return;
    stopped = true;
    if (activePlay === own) activePlay = null;
    delete map!.dataset.cityPlayTool;
    document.removeEventListener('pointerdown', pointerDown, true);
    document.removeEventListener('pointerup', pointerUp, true);
    document.removeEventListener('pointercancel', pointerCancel, true);
    document.removeEventListener('keydown', keyDown, true);
    document.removeEventListener('contextmenu', contextMenu, true);
    document.removeEventListener('visibilitychange', visibility);
    window.removeEventListener('pagehide', stop);
    observer.disconnect();
    cancel.removeEventListener('click', stop);
    status.remove();
    for (const timer of timers) window.clearTimeout(timer);
    for (const effect of effects) effect.remove();
    // Preserve the capture listener for this completed gesture's click only.
    if (!suppressClick) document.removeEventListener('click', click, true);
    options.onStopped?.();
  }

  function acceptable(target: EventTarget | null): target is Element {
    if (!(target instanceof Element) || !map!.contains(target)) return false;
    if (target.closest('.gx-crew-popover,.gx-city-play-status,.react-flow__controls,.react-flow__minimap,.gx-city-preferences')) return false;
    if (target.closest('.gx-ground-actor__hit')) return true;
    const control = target.closest('button,a,input,textarea,select,[role="button"],[role="dialog"],[contenteditable="true"]');
    // React Flow may give its node wrapper a button role; its artwork remains a map target.
    return !control || control.matches('.react-flow__node[data-id]');
  }
  function markClick(event: PointerEvent) {
    suppressClick = { x: event.clientX, y: event.clientY };
    window.clearTimeout(clickTimer);
    clickTimer = window.setTimeout(() => {
      suppressClick = undefined;
      if (stopped) document.removeEventListener('click', click, true);
    }, 750);
  }
  function click(event: MouseEvent) {
    if (!suppressClick || event.detail === 0 || !acceptable(event.target)
      || Math.hypot(event.clientX - suppressClick.x, event.clientY - suppressClick.y) > 12) return;
    suppressClick = undefined;
    window.clearTimeout(clickTimer);
    event.preventDefault(); event.stopImmediatePropagation();
    if (stopped) document.removeEventListener('click', click, true);
  }
  function pointerDown(event: PointerEvent) {
    if (event.button !== 0 || !acceptable(event.target)) return;
    down = { pointer: event.pointerId, x: event.clientX, y: event.clientY };
    event.preventDefault(); event.stopImmediatePropagation();
  }
  function pointerCancel() { down = undefined; }
  function pointerUp(event: PointerEvent) {
    if (!down || down.pointer !== event.pointerId) return;
    const start = down; down = undefined;
    if (!acceptable(event.target)) return;
    event.preventDefault(); event.stopImmediatePropagation(); markClick(event);
    if (Math.hypot(event.clientX - start.x, event.clientY - start.y) > 12) return;
    if (!options.source.isConnected) { stop(); return; }
    if (options.mode === 'cursorWhip') { swoosh(event.clientX, event.clientY); return; }
    const actor = event.target.closest<HTMLElement>('[data-ground-hero]');
    const node = event.target.closest<HTMLElement>('.react-flow__node[data-id]');
    const target = cityPlayTarget(options.getTargets(), actor?.dataset.groundHero, node?.dataset.id);
    if (!target) {
      options.onFeedback('Нажмите на другого героя или на объект проекта. Esc — отмена.');
      return;
    }
    const message = options.onScene(options.mode, target);
    options.onFeedback(message);
    stop();
  }
  function swoosh(clientX: number, clientY: number) {
    const now = performance.now();
    if (now - lastEffect < 180) return;
    lastEffect = now;
    const rect = map!.getBoundingClientRect();
    const effect = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    effect.setAttribute('viewBox', '0 0 180 120');
    effect.setAttribute('aria-hidden', 'true');
    effect.classList.add('gx-city-play-swoosh');
    effect.style.left = `${clientX - rect.left}px`;
    effect.style.top = `${clientY - rect.top}px`;
    const ribbon = document.createElementNS(effect.namespaceURI, 'path');
    ribbon.setAttribute('d', 'M12 104C44 72 22 29 80 22S148 92 164 58');
    ribbon.setAttribute('class', 'gx-city-play-swoosh__ribbon');
    const spark = document.createElementNS(effect.namespaceURI, 'path');
    spark.setAttribute('d', 'm164 58 1-17m3 18 12-7m-14 12 7 12');
    spark.setAttribute('class', 'gx-city-play-swoosh__spark');
    effect.append(ribbon, spark); map!.append(effect); effects.add(effect);
    const timer = window.setTimeout(() => { effect.remove(); effects.delete(effect); timers.delete(timer); }, 480);
    timers.add(timer);
  }
  function keyDown(event: KeyboardEvent) {
    if (event.key !== 'Escape') return;
    event.preventDefault(); event.stopImmediatePropagation(); stop();
  }
  function contextMenu(event: MouseEvent) {
    if (!(event.target instanceof Element) || !map!.contains(event.target)) return;
    event.preventDefault(); event.stopImmediatePropagation(); stop();
  }
  function visibility() { if (document.hidden) stop(); }
  const observer = new MutationObserver(() => {
    if (!map!.isConnected || !options.source.isConnected) stop();
  });
  observer.observe(document.documentElement, { childList: true, subtree: true });
  cancel.addEventListener('click', stop);
  document.addEventListener('pointerdown', pointerDown, true);
  document.addEventListener('pointerup', pointerUp, true);
  document.addEventListener('pointercancel', pointerCancel, true);
  document.addEventListener('click', click, true);
  document.addEventListener('keydown', keyDown, true);
  document.addEventListener('contextmenu', contextMenu, true);
  document.addEventListener('visibilitychange', visibility);
  window.addEventListener('pagehide', stop);
  return true;
}
