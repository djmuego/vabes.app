/* User-owned visual connection targets and bend points; no process authority. */
(function (root) {
  'use strict';
  if (root.VabesHomeConnections) return;

  const STORAGE_KEY = 'vabes.home.connections.v1';
  const CARD_ID = /^(?:project|provider|lane):[A-Za-z0-9._:|+/-]{1,128}$/;
  const HERO_ID = /^hero:[A-Za-z0-9._:-]{1,80}$/;
  const OBJECT_ID = /^(?:ship:[A-Za-z0-9-]{1,64}|architect:main|sphere:main)$/;
  const SHIP_ID = /^ship:[A-Za-z0-9-]{1,64}$/;
  const MAX_LINKS = 256;
  const MAX_WAYPOINTS = 32;
  const connections = new Map();
  const disconnected = new Set();
  const isDisconnected = sourceId => disconnected.has(sourceId);
  const handleLayers = new Map();
  const objectLayers = new WeakMap();
  const objectLayoutSignatures = new WeakMap();
  const wiredMenus = new WeakSet();
  let initialized = false;
  let observer = null;
  let activeDrag = null;
  let activeWaypointDrag = null;
  let waypointSequence = 0;
  let routeSequence = 0;
  let selectedSource = null;
  let suppressNextClick = false;
  let suppressClickListener = null;
  let connectionRevision = 0;

  const validSource = (id) => typeof id === 'string' && id.length <= 160 && (CARD_ID.test(id) || HERO_ID.test(id) || OBJECT_ID.test(id));
  const copyPoint = (point) => ({ id: point.id, x: point.x, y: point.y });

  function normalizeTarget(target) {
    if (target === null) return null;
    if (!target || typeof target !== 'object') return undefined;
    if (target.kind === 'sphere') return { kind: 'architect' };
    if (target.kind === 'architect' || target.kind === 'house') return { kind: 'architect' };
    if (target.kind === 'ship' && typeof target.shipId === 'string' && SHIP_ID.test(target.shipId)) {
      return { kind: 'ship', shipId: target.shipId };
    }
    const heroId = target.kind === 'agent' ? target.heroId : null;
    if (heroId && HERO_ID.test(heroId)) return { kind: 'agent', heroId };
    const cardId = target.kind === 'card' ? (target.cardId || target.sourceId) : null;
    if (cardId && validSource(cardId)) return { kind: 'card', cardId };
    if (target.kind === 'auto') return { kind: 'auto' };
    return undefined;
  }

  // Map markers: one stroke family per role so the legend matches live wires.
  const EXECUTOR_STROKE = '#52b8ff';
  const AGENT_STROKE = '#52b8ff';
  const CONNECT_LAMP = '#6dffa8';
  const LINK_MARKERS = Object.freeze([
    Object.freeze({ id: 'project', stroke: '#f16b72', ru: 'Проекты', en: 'Projects' }),
    Object.freeze({ id: 'executor', stroke: EXECUTOR_STROKE, ru: 'Исполнители', en: 'Executors' }),
    Object.freeze({ id: 'ship', stroke: '#52b8ff', ru: 'Корабли', en: 'Ships' }),
    Object.freeze({ id: 'reserve', stroke: AGENT_STROKE, ru: 'Фоновые · 3', en: 'Background · 3' }),
    Object.freeze({ id: 'core', stroke: '#f2c66f', ru: 'К ядру', en: 'To core' }),
  ]);
  // Simple n8n-like bend presets (normalized stage fractions).
  const LINK_TEMPLATES = Object.freeze([
    Object.freeze({ id: 'direct', ru: 'Прямая', en: 'Straight' }),
    Object.freeze({ id: 'elbow', ru: 'Угол', en: 'Elbow' }),
    Object.freeze({ id: 'step', ru: 'Ступень', en: 'Step' }),
    Object.freeze({ id: 'bypass-low', ru: 'Обход снизу', en: 'Low bypass' }),
    Object.freeze({ id: 'bypass-high', ru: 'Обход сверху', en: 'High bypass' }),
  ]);
  function templatePoints(id, a, b) {
    const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
    if (id === 'elbow') return [{ x: b.x, y: a.y }];
    if (id === 'step') return [{ x: mx, y: a.y }, { x: mx, y: b.y }];
    if (id === 'bypass-low') { const y = Math.min(.92, Math.max(a.y, b.y, .7) + .06); return [{ x: a.x, y }, { x: b.x, y }]; }
    if (id === 'bypass-high') { const y = Math.max(.08, Math.min(a.y, b.y, .3) - .06); return [{ x: a.x, y }, { x: b.x, y }]; }
    return [];
  }
  function applyTemplate(sourceId, templateId, stage) {
    if (!validSource(sourceId) || !LINK_TEMPLATES.some((item) => item.id === templateId)) return { ok: false };
    const connection = connections.get(sourceId);
    if (!connection) return { ok: false };
    const host = stage || [...handleLayers.keys()][0] || root.document?.querySelector?.('.vfh-stage');
    if (!host) return { ok: false };
    const sourceEl = [...objectSources(host).entries()].find(([id]) => id === sourceId)?.[1]
      || [...host.querySelectorAll('[data-route-source]')].find((n) => n.dataset.routeSource === sourceId)?.closest?.('.vfh-node,.vfh-helper,.vfh-map-ship')
      || host.querySelector(`[data-flow-node="${sourceId}"],.vfh-helper[data-helper-id="${String(sourceId).replace(/^hero:/,'')}"],.vfh-map-ship[data-ship-id="${sourceId}"]`);
    const targetEl = elementForTarget(host.ownerDocument, connection.target);
    const rect = host.getBoundingClientRect();
    if (!sourceEl || !targetEl || !rect.width) return { ok: false };
    const s = sourceEl.getBoundingClientRect(), t = targetEl.getBoundingClientRect();
    const a = { x: (s.left + s.width / 2 - rect.left) / rect.width, y: (s.top + s.height / 2 - rect.top) / rect.height };
    const b = { x: (t.left + t.width / 2 - rect.left) / rect.width, y: (t.top + t.height / 2 - rect.top) / rect.height };
    return setWaypoints(sourceId, templatePoints(templateId, a, b));
  }
  const RESERVE_ID = /(?:^hero:)?(?:06-sofa|07-pip|08-patch)$|ship:reserve-/i;
  function isReserveSource(sourceId, pilotId) {
    return RESERVE_ID.test(String(sourceId || '')) || RESERVE_ID.test(String(pilotId || '')) || /(?:06-sofa|07-pip|08-patch)/i.test(String(sourceId || ''));
  }
  function heroStroke(sourceId, pilotId, agentColor) {
    const id = String(pilotId || sourceId || '').replace(/^hero:/, '');
    const hero = root.VabesTeamArt?.characters?.find((h) => h.id === id);
    return hero?.color || agentColor || null;
  }
  function linkAppearance(sourceId, target, agentColor, pilotId) {
    const kind = target?.kind;
    if (typeof sourceId === 'string' && sourceId.startsWith('project:')) return { channel: 'left', stroke: '#f16b72', feed: false, marker: 'project' };
    if (typeof sourceId === 'string' && (sourceId.startsWith('provider:') || sourceId.startsWith('lane:'))) return { channel: 'right', stroke: EXECUTOR_STROKE, feed: false, marker: 'executor' };
    if (typeof sourceId === 'string' && sourceId.startsWith('hero:')) {
      return { channel: null, stroke: AGENT_STROKE, feed: false, marker: isReserveSource(sourceId, pilotId) ? 'reserve' : 'agent' };
    }
    if (typeof sourceId === 'string' && sourceId.startsWith('ship:') && kind === 'ship') return { channel: 'right', stroke: AGENT_STROKE, feed: true, marker: 'ship' };
    if (kind === 'ship' || kind === 'architect') return { channel: 'right', stroke: AGENT_STROKE, feed: false, marker: 'ship' };
    if (kind === 'agent') return { channel: null, stroke: AGENT_STROKE, feed: false, marker: 'agent' };
    return { channel: null, stroke: '#9db9d2', feed: false, marker: 'other' };
  }

  function freshWaypointId() {
    waypointSequence++;
    return 'wp-' + Date.now().toString(36) + '-' + waypointSequence.toString(36);
  }

  function normalizeWaypoints(raw) {
    if (!Array.isArray(raw) || raw.length > MAX_WAYPOINTS) return undefined;
    const ids = new Set();
    const points = [];
    for (const point of raw) {
      if (!point || !Number.isFinite(point.x) || !Number.isFinite(point.y)) return undefined;
      let id = typeof point.id === 'string' && /^[A-Za-z0-9_-]{1,64}$/.test(point.id) ? point.id : freshWaypointId();
      while (ids.has(id)) id = freshWaypointId();
      ids.add(id);
      points.push({ id, x: Math.max(0, Math.min(1, point.x)), y: Math.max(0, Math.min(1, point.y)) });
    }
    return points;
  }

  function wouldCycle(sourceId, target) {
    if (target?.kind !== 'card') return false;
    let cursor = target.cardId;
    const seen = new Set();
    while (cursor) {
      if (cursor === sourceId || seen.has(cursor)) return true;
      seen.add(cursor);
      const next = connections.get(cursor)?.target;
      cursor = next?.kind === 'card' ? next.cardId : null;
    }
    return false;
  }

  function persist() {
    try {
      const record = Object.create(null);
      for (const sourceId of disconnected) record[sourceId] = { disconnected: true };
      for (const [sourceId, connection] of connections) {
        record[sourceId] = { target: connection.target, waypoints: connection.waypoints };
      }
      localStorage.setItem(STORAGE_KEY, JSON.stringify(record));
      return true;
    } catch {
      return false;
    }
  }

  function emit(sourceId, persisted) {
    if (root.document && typeof root.CustomEvent === 'function') {
      root.document.dispatchEvent(new root.CustomEvent('vabes-home-connection', {
        detail: { sourceId, target: get(sourceId), waypoints: getWaypoints(sourceId), persisted },
      }));
    }
  }

  function get(sourceId) {
    if (!validSource(sourceId)) return null;
    const target = connections.get(sourceId)?.target;
    return target ? { ...target } : null;
  }

  function getWaypoints(sourceId) {
    if (!validSource(sourceId)) return [];
    return (connections.get(sourceId)?.waypoints || []).map(copyPoint);
  }

  function getConnection(sourceId) {
    const target = get(sourceId);
    return target ? { target, waypoints: getWaypoints(sourceId) } : null;
  }

  function snapshot() {
    const result = Object.create(null);
    for (const sourceId of disconnected) result[sourceId] = { disconnected: true };
    for (const [sourceId, connection] of connections) {
      result[sourceId] = { target: { ...connection.target }, waypoints: connection.waypoints.map(copyPoint) };
    }
    return result;
  }

  function restore(rawSnapshot, options = {}) {
    const previousIds = [...connections.keys()];
    const source = rawSnapshot?.connections && typeof rawSnapshot.connections === 'object'
      ? rawSnapshot.connections
      : rawSnapshot;
    connections.clear();
    disconnected.clear();
    if (source && typeof source === 'object' && !Array.isArray(source)) {
      for (const [sourceId, raw] of Object.entries(source).slice(0, MAX_LINKS)) {
        if (!validSource(sourceId)) continue;
        if (raw?.disconnected === true) { disconnected.add(sourceId); continue; }
        const record = raw?.target ? raw : { target: raw, waypoints: [] };
        const target = normalizeTarget(record.target);
        const waypoints = normalizeWaypoints(record.waypoints || []);
        if (!target || !waypoints || target.kind === 'card' && (target.cardId === sourceId || wouldCycle(sourceId, target))) continue;
        connections.set(sourceId, { target, waypoints });
      }
    }
    const persisted = persist();
    connectionRevision++;
    renderAllHandles();
    if (!options.silent) {
      for (const sourceId of new Set([...previousIds, ...connections.keys()])) emit(sourceId, persisted);
    }
    return { ok: true, persisted, connections: snapshot() };
  }

  function changed(sourceId) {
    connectionRevision++;
    const persisted = persist();
    renderAllHandles();
    emit(sourceId, persisted);
    return persisted;
  }

  function set(sourceId, rawTarget, options = {}) {
    if (!validSource(sourceId)) return { ok: false, sourceId, target: null, persisted: false };
    if (options.silent && disconnected.has(sourceId)) return { ok: false, sourceId, reason: 'disconnected' };
    const target = normalizeTarget(rawTarget);
    if (target === undefined || (target?.kind === 'card' && (target.cardId === sourceId || wouldCycle(sourceId, target)))) {
      return { ok: false, sourceId, target: null, persisted: false };
    }
    if (target && (target.kind === 'agent' && target.heroId === sourceId || target.kind === 'ship' && target.shipId === sourceId || target.kind === 'sphere' && sourceId === 'sphere:main')) {
      return { ok: false, sourceId, target: null, persisted: false };
    }
    if (target && !connections.has(sourceId) && connections.size >= MAX_LINKS) return { ok: false, sourceId, target: null, persisted: false };
    disconnected.delete(sourceId);
    if (target) {
      const previous = connections.get(sourceId);
      connections.set(sourceId, { target, waypoints: previous?.waypoints || [] });
    } else {
      connections.delete(sourceId);
    }
    if (options.silent) {
      persist();
      connectionRevision++;
      return { ok: true, sourceId, target: target ? { ...target } : null, persisted: false };
    }
    return { ok: true, sourceId, target: target ? { ...target } : null, persisted: changed(sourceId) };
  }

  function setWaypoints(sourceId, rawPoints) {
    const previous = connections.get(sourceId);
    if (!validSource(sourceId) || !previous) return { ok: false, sourceId, waypoints: [], persisted: false };
    const waypoints = normalizeWaypoints(rawPoints);
    if (!waypoints) return { ok: false, sourceId, waypoints: [], persisted: false };
    const stage = stageForSource(sourceId);
    if (stage) for (const point of waypoints) Object.assign(point, protectPoint(point, stage));
    previous.waypoints = waypoints;
    return { ok: true, sourceId, waypoints: getWaypoints(sourceId), persisted: changed(sourceId) };
  }

  function stageForSource(sourceId) {
    const doc = root.document;
    if (!doc) return null;
    for (const port of doc.querySelectorAll?.('[data-route-source]') || []) {
      if (port.dataset.routeSource === sourceId) return port.closest('.vfh-stage');
    }
    return null;
  }

  function protectPoint(point) {
    return { x: Math.max(0, Math.min(1, point.x)), y: Math.max(0, Math.min(1, point.y)) };
  }

  function insertWaypoint(sourceId, point, index) {
    if (!validSource(sourceId)) return { ok: false, sourceId, waypoints: [], persisted: false };
    let created = false;
    if (!connections.has(sourceId)) {
      if (connections.size >= MAX_LINKS) return { ok: false, sourceId, waypoints: [], persisted: false };
      connections.set(sourceId, { target: { kind: 'auto' }, waypoints: [] });
      created = true;
    }
    const existing = connections.get(sourceId);
    if (!existing || !point || !Number.isFinite(point.x) || !Number.isFinite(point.y)) {
      if (created) connections.delete(sourceId);
      return { ok: false, sourceId, waypoints: [], persisted: false };
    }
    if (existing.waypoints.length >= MAX_WAYPOINTS) return { ok: false, sourceId, waypoints: getWaypoints(sourceId), persisted: false };
    const safe = protectPoint(point, stageForSource(sourceId));
    const next = existing.waypoints.map(copyPoint);
    const insertion = Number.isInteger(index) ? Math.max(0, Math.min(next.length, index)) : next.length;
    next.splice(insertion, 0, { id: freshWaypointId(), x: safe.x, y: safe.y });
    return setWaypoints(sourceId, next);
  }

  function moveWaypoint(sourceId, waypointId, point) {
    const points = getWaypoints(sourceId);
    const index = points.findIndex((item) => item.id === waypointId);
    if (index < 0 || !point || !Number.isFinite(point.x) || !Number.isFinite(point.y)) return { ok: false, sourceId, waypoints: points, persisted: false };
    const safe = protectPoint(point, stageForSource(sourceId));
    points[index] = { ...points[index], ...safe };
    return setWaypoints(sourceId, points);
  }

  function removeWaypoint(sourceId, waypointId) {
    const points = getWaypoints(sourceId);
    const next = points.filter((item) => item.id !== waypointId);
    if (next.length === points.length) return { ok: false, sourceId, waypoints: points, persisted: false };
    return setWaypoints(sourceId, next);
  }

  function disconnect(sourceId) {
    if (!validSource(sourceId)) return { ok: false };
    connections.delete(sourceId);
    disconnected.add(sourceId);
    return { ok: true, sourceId, target: null, persisted: changed(sourceId) };
  }

  function clear(sourceId) {
    if (sourceId !== undefined) return set(sourceId, null);
    connections.clear();
    disconnected.clear();
    return { ok: true, sourceId: null, target: null, persisted: changed(null) };
  }

  function load() {
    try {
      const parsed = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}');
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return;
      for (const [sourceId, raw] of Object.entries(parsed).slice(0, MAX_LINKS)) {
        if (!validSource(sourceId)) continue;
        if (raw?.disconnected === true) { disconnected.add(sourceId); continue; }
        const record = raw?.target ? raw : { target: raw, waypoints: [] };
        const target = normalizeTarget(record.target);
        const waypoints = normalizeWaypoints(record.waypoints || []);
        if (!target || !waypoints || target.kind === 'card' && (target.cardId === sourceId || wouldCycle(sourceId, target))) continue;
        connections.set(sourceId, { target, waypoints });
      }
    } catch {
      // Ignore malformed or unavailable local storage.
    }
  }

  function viewportSize(stage) {
    const mobile = stage?.closest('.vfh-root')?.dataset.mobile === 'true' || (stage?.getBoundingClientRect().width || root.innerWidth) <= 650;
    return mobile ? { width: 600, height: 1000 } : { width: 1000, height: 590 };
  }

  function stagePoint(event, stage) {
    const rect = stage.getBoundingClientRect();
    return { x: (event.clientX - rect.left) / Math.max(1, rect.width), y: (event.clientY - rect.top) / Math.max(1, rect.height) };
  }

  function viewPoint(clientX, clientY, stage) {
    const rect = stage.getBoundingClientRect();
    const view = viewportSize(stage);
    return { x: (clientX - rect.left) / Math.max(1, rect.width) * view.width, y: (clientY - rect.top) / Math.max(1, rect.height) * view.height };
  }

  function sourcePoint(port) {
    if (port.tagName?.toLowerCase() === 'path') {
      const marker = [...port.ownerDocument.querySelectorAll('.vfh-port[data-route-source]')]
        .find((node) => node.dataset.routeSource === port.dataset.routeSource);
      if (marker) port = marker;
    }
    const rect = port.getBoundingClientRect();
    return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
  }

  function elementForTarget(doc, target) {
    if (!target) return null;
    if (target.kind === 'sphere') return doc.querySelector('.vfh-console,[data-main-figure],.vfh-center>.vfh-figure');
    if (target.kind === 'architect') return doc.querySelector('.vfh-console,[data-main-figure],.vfh-center>.vfh-figure');
    if (target.kind === 'ship') return [...doc.querySelectorAll('.vfh-map-ship[data-ship-id]')].find((node) => node.dataset.shipId === target.shipId) || null;
    if (target.kind === 'agent') return [...doc.querySelectorAll('.vfh-helper[data-helper-id]')].find((node) => node.dataset.helperId === target.heroId || `hero:${node.dataset.helperId}` === target.heroId) || null;
    if (target.kind === 'card') return [...doc.querySelectorAll('.vfh-node[data-flow-node]')].find((node) => node.dataset.flowNode === target.cardId) || null;
    return null;
  }

  function validPreviewTarget(sourceId, target) {
    return !!target && !(target.kind === 'card' && (target.cardId === sourceId || wouldCycle(sourceId, target))) && !(target.kind === 'ship' && target.shipId === sourceId) && !(target.kind === 'sphere' && sourceId === 'sphere:main') && !(target.kind === 'agent' && target.heroId === sourceId);
  }

  function clearCandidate(drag) {
    if (!drag?.candidateElement) return;
    drag.candidateElement.classList?.remove('vfh-route-drop-candidate');
    if (drag.candidateElement.dataset) delete drag.candidateElement.dataset.routeCandidate;
    drag.candidateElement = null;
  }

  function updateCandidate(drag, target) {
    const element = validPreviewTarget(drag.sourceId, target) ? elementForTarget(drag.port.ownerDocument, target) : null;
    if (drag.candidateElement === element) return;
    clearCandidate(drag);
    if (element) {
      element.classList?.add('vfh-route-drop-candidate');
      if (element.dataset) element.dataset.routeCandidate = 'true';
      drag.candidateElement = element;
    }
  }

  function candidateEndpoint(drag, target, pointerX, pointerY) {
    const element = elementForTarget(drag.port.ownerDocument, target);
    const rect = element?.getBoundingClientRect();
    if (!rect) return { x: pointerX, y: pointerY };
    if (target.kind === 'sphere') {
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      let dx = drag.sourceClient.x - cx;
      let dy = drag.sourceClient.y - cy;
      if (Math.hypot(dx, dy) < .001) { dx = 0; dy = -1; }
      const length = Math.sqrt((dx * dx) / (rect.width * rect.width) + (dy * dy) / (rect.height * rect.height)) || 1;
      return { x: cx + dx / length * .32, y: cy + dy / length * .32 };
    }
    let x = Math.max(rect.left, Math.min(rect.right, drag.sourceClient.x));
    let y = Math.max(rect.top, Math.min(rect.bottom, drag.sourceClient.y));
    if (x > rect.left && x < rect.right && y > rect.top && y < rect.bottom) {
      const edges = [
        { side: 'left', distance: x - rect.left }, { side: 'right', distance: rect.right - x },
        { side: 'top', distance: y - rect.top }, { side: 'bottom', distance: rect.bottom - y },
      ].sort((a, b) => a.distance - b.distance);
      if (edges[0].side === 'left') x = rect.left;
      else if (edges[0].side === 'right') x = rect.right;
      else if (edges[0].side === 'top') y = rect.top;
      else y = rect.bottom;
    }
    return { x, y };
  }

  function previewPath(drag, end) {
    const start = drag.start;
    const geometry = root.VabesRouteGeometry?.path;
    if (typeof geometry === 'function') {
      const stageRect = drag.stage.getBoundingClientRect();
      const view = viewportSize(drag.stage);
      try {
        const route = geometry([start, end], { well: null });
        if (typeof route === 'string' && route) return route;
      } catch { /* Fall back to the simple preview curve. */ }
    }
    const dx = end.x - start.x;
    const dy = end.y - start.y;
    return `M ${start.x} ${start.y} C ${start.x + dx / 3} ${start.y + dy / 3}, ${start.x + dx * 2 / 3} ${start.y + dy * 2 / 3}, ${end.x} ${end.y}`;
  }

  function drawDrag(event) {
    if (!activeDrag) return;
    if (Math.hypot(event.clientX - activeDrag.clientX, event.clientY - activeDrag.clientY) > 5) activeDrag.moved = true;
    const candidate = activeDrag.moved ? targetAt(activeDrag.port.ownerDocument, event.clientX, event.clientY) : null;
    updateCandidate(activeDrag, candidate);
    const endpoint = candidate && validPreviewTarget(activeDrag.sourceId, candidate)
      ? candidateEndpoint(activeDrag, candidate, event.clientX, event.clientY)
      : { x: event.clientX, y: event.clientY };
    activeDrag.path.setAttribute('d', previewPath(activeDrag, viewPoint(endpoint.x, endpoint.y, activeDrag.stage)));
  }

  function startConnectionDrag(event, port) {
    const sourceId = port.dataset.routeSource;
    const stage = port.closest('.vfh-stage');
    if (!validSource(sourceId) || !stage) return;
    const start = sourcePoint(port);
    const svg = port.ownerDocument.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('class', 'vfh-connection-preview');
    const view = viewportSize(stage);
    svg.setAttribute('viewBox', `0 0 ${view.width} ${view.height}`);
    svg.setAttribute('preserveAspectRatio', 'none');
    svg.setAttribute('preserveAspectRatio', 'none');
    svg.setAttribute('aria-hidden', 'true');
    svg.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:30;overflow:visible;mask:none;-webkit-mask:none';
    const path = port.ownerDocument.createElementNS('http://www.w3.org/2000/svg', 'path');
    path.setAttribute('fill', 'none');
    path.setAttribute('stroke', '#e9d7a3');
    path.setAttribute('stroke-width', '2');
    path.setAttribute('stroke-dasharray', '5 5');
    svg.append(path);
    stage.append(svg);
    activeDrag = { sourceId, stage, pointerId: event.pointerId, port, svg, path, clientX: event.clientX, clientY: event.clientY, sourceClient: start, moved: false, start: viewPoint(start.x, start.y, stage) };
    drawDrag(event);
    event.preventDefault();
    event.stopPropagation();
  }

  function onSphereSurface(element) {
    return !!element?.closest?.('[data-ship-reactor],.vfh-ship-reactor,.vfh-owl-sphere,[data-owl-sphere],.vfh-owl-sphere--fire,[data-ship-fire-sphere]');
  }

  function hullMagnetBox(doc) {
    const main = doc.querySelector('.vfh-console,[data-main-figure],.vfh-center>.vfh-figure');
    if (!main) return null;
    const hull = main.querySelector('.vfh-console-hit,.vfh-console-floor,.vfh-console') || main;
    return hull.getBoundingClientRect();
  }
  function closestTarget(element) {
    if (!element?.closest) return null;
    if (onSphereSurface(element)) return null;
    if (element.closest('[data-ship-aura]') && !onSphereSurface(element)) return { kind: 'architect' };
    const ship = element.closest('.vfh-map-ship[data-ship-id]');
    if (ship && SHIP_ID.test(ship.dataset.shipId)) return { kind: 'ship', shipId: ship.dataset.shipId };
    const helper = element.closest('.vfh-helper[data-helper-id]');
    if (helper) {
      const heroId = helper.dataset.helperId.startsWith('hero:') ? helper.dataset.helperId : `hero:${helper.dataset.helperId}`;
      if (HERO_ID.test(heroId)) return { kind: 'agent', heroId };
    }
    if (element.closest('.vfh-console,[data-main-figure],.vfh-center>.vfh-figure')) return { kind: 'architect' };
    const card = element.closest('.vfh-node[data-flow-node]');
    if (card && validSource(card.dataset.flowNode)) return { kind: 'card', cardId: card.dataset.flowNode };
    return null;
  }

  function insideExpanded(rect, x, y, padding) {
    return rect.width > 0 && rect.height > 0 && x >= rect.left - padding && x <= rect.right + padding && y >= rect.top - padding && y <= rect.bottom + padding;
  }

  function auraMagnetHit(doc, x, y) {
    const box = hullMagnetBox(doc);
    if (!box) return null;
    const pad = Math.max(48, Math.min(box.width, box.height) * .12);
    return insideExpanded(box, x, y, pad) ? { kind: 'architect' } : null;
  }

  function targetAt(doc, x, y) {
    const magnet = auraMagnetHit(doc, x, y);
    if (magnet) return magnet;
    const hit = doc.elementFromPoint?.(x, y);
    if (onSphereSurface(hit)) {
      const hull = hullMagnetBox(doc);
      if (hull && insideExpanded(hull, x, y, 36)) return { kind: 'architect' };
    } else {
      const direct = closestTarget(hit);
      if (direct) return direct;
    }
    const ships = [...doc.querySelectorAll('.vfh-map-ship[data-ship-id]')]
      .filter((node) => SHIP_ID.test(node.dataset.shipId))
      .map((node) => ({ node, rect: node.getBoundingClientRect() }))
      .filter((item) => insideExpanded(item.rect, x, y, Math.max(24, Math.min(item.rect.width, item.rect.height) * .2)))
      .sort((a, b) => (a.rect.width * a.rect.height) - (b.rect.width * b.rect.height));
    if (ships.length) return { kind: 'ship', shipId: ships[0].node.dataset.shipId };
    const main = doc.querySelector('.vfh-console,[data-main-figure],.vfh-center>.vfh-figure');
    if (main && insideExpanded(main.getBoundingClientRect(), x, y, 32)) return { kind: 'architect' };
    const cards = [...doc.querySelectorAll('.vfh-node[data-flow-node]')]
      .filter((node) => validSource(node.dataset.flowNode))
      .map((node) => ({ node, rect: node.getBoundingClientRect() }))
      .filter((item) => insideExpanded(item.rect, x, y, 16))
      .sort((a, b) => (a.rect.width * a.rect.height) - (b.rect.width * b.rect.height));
    return cards.length ? { kind: 'card', cardId: cards[0].node.dataset.flowNode } : null;
  }

  function finishConnectionDrag(event) {
    if (!activeDrag || event.pointerId !== activeDrag.pointerId) return false;
    const drag = activeDrag;
    const target = drag.moved ? targetAt(drag.port.ownerDocument, event.clientX, event.clientY) : null;
    suppressNextClick = drag.moved;
    clearCandidate(drag);
    drag.svg.remove();
    activeDrag = null;
    if (target) {
      const result = set(drag.sourceId, target);
      if (result.ok) armClickSuppression(target);
    }
    else if (!drag.moved) {
      selectedSource = drag.sourceId;
      drag.port.classList?.add('vfh-route-source-selected');
      armClickSuppression(null, drag.sourceId);
    }
    event.preventDefault();
    event.stopPropagation();
    return true;
  }

  function cancelDrags() {
    if (activeDrag) { clearCandidate(activeDrag); activeDrag.svg.remove(); }
    activeDrag = null;
    if (activeWaypointDrag) renderAllHandles();
    activeWaypointDrag = null;
  }

  function layerFor(stage) {
    let svg = handleLayers.get(stage);
    if (svg) return svg;
    svg = stage.ownerDocument.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('class', 'vfh-connection-waypoints');
    svg.setAttribute('aria-label', 'Точки изгиба соединений');
    svg.setAttribute('preserveAspectRatio', 'none');
    svg.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;z-index:20;overflow:visible;pointer-events:none';
    stage.append(svg);
    handleLayers.set(stage, svg);
    return svg;
  }

  function renderStageHandles(stage) {
    if (!stage?.isConnected) return;
    const svg = layerFor(stage);
    const view = viewportSize(stage);
    svg.setAttribute('viewBox', `0 0 ${view.width} ${view.height}`);
    svg.setAttribute('preserveAspectRatio', 'none');
    svg.replaceChildren();
    const sourceIds = new Set([...stage.querySelectorAll('[data-route-source]')].map((node) => node.dataset.routeSource));
    for (const [sourceId, connection] of connections) {
      if (!sourceIds.has(sourceId)) continue;
      if (stage.dataset.connectionArmed && stage.dataset.connectionArmed !== sourceId) continue;
      const painted = stage.querySelector(`.vfh-object-connection[data-route-source="${sourceId}"],.vfh-route-handle[data-route-source="${sourceId}"]`);
      const points = connection.waypoints.length
        ? connection.waypoints.map((point) => ({ id: point.id, x: point.x * view.width, y: point.y * view.height }))
        : (() => {
          if (!painted || typeof painted.getTotalLength !== 'function') return [];
          try {
            const length = painted.getTotalLength();
            if (!(length > 8)) return [];
            const mid = painted.getPointAtLength(length / 2);
            return [{ id: '', x: mid.x, y: mid.y, mid: true }];
          } catch { return []; }
        })();
      for (const point of points) {
        const circle = stage.ownerDocument.createElementNS('http://www.w3.org/2000/svg', 'circle');
        circle.setAttribute('class', 'vfh-waypoint-handle');
        circle.setAttribute('cx', String(point.x));
        circle.setAttribute('cy', String(point.y));
        circle.setAttribute('r', '3.2');
        circle.setAttribute('tabindex', '0');
        circle.setAttribute('role', 'button');
        circle.setAttribute('aria-label', point.mid ? 'Точка изгиба по центру сегмента' : 'Точка изгиба маршрута; правый клик — удалить');
        circle.dataset.sourceId = sourceId;
        if (point.id) circle.dataset.waypointId = point.id;
        if (point.mid) circle.dataset.midInsert = '1';
        svg.append(circle);
      }
    }
  }

  function renderAllHandles() {
    if (!initialized || !root.document) return;
    const stages = [...root.document.querySelectorAll('.vfh-stage')];
    const current = new Set(stages);
    for (const [stage, svg] of handleLayers) if (!current.has(stage)) {
      svg.remove();
      handleLayers.delete(stage);
    }
    for (const stage of stages) renderStageHandles(stage);
  }

  function objectSources(stage) {
    const result = new Map();
    for (const ship of stage.querySelectorAll('.vfh-map-ship[data-ship-id]')) {
      if (SHIP_ID.test(ship.dataset.shipId)) result.set(ship.dataset.shipId, ship);
    }
    for (const helper of stage.querySelectorAll('.vfh-helper[data-helper-id]')) {
      const raw = helper.dataset.helperId;
      const id = raw.startsWith('hero:') ? raw : `hero:${raw}`;
      if (HERO_ID.test(id)) result.set(id, helper);
    }
    const architect = stage.querySelector('.vfh-console,[data-main-figure],.vfh-center>.vfh-figure');
    if (architect) result.set('architect:main', architect);
    return result;
  }

  function cardEdgePort(rect, toward) {
    if (!rect || !(rect.width > 0) || !(rect.height > 0)) return null;
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const tx = typeof toward?.x === 'number' ? toward.x : cx;
    const facing = tx >= cx ? 1 : -1;
    return { x: cx + facing * (rect.width / 2), y: cy };
  }

  function svgPortClient(doc, cardId) {
    const ports = doc.querySelectorAll?.('.vfh-port[data-route-source]') || [];
    const port = [...ports].find((node) => node.dataset?.routeSource === cardId);
    const svg = port?.ownerSVGElement;
    if (!svg || !port) return null;
    const rect = svg.getBoundingClientRect?.();
    const vb = svg.viewBox?.baseVal;
    const cx = Number(port.getAttribute('cx'));
    const cy = Number(port.getAttribute('cy'));
    if (!rect?.width || !vb?.width || !vb?.height || !Number.isFinite(cx) || !Number.isFinite(cy)) return null;
    return {
      x: rect.left + (cx / vb.width) * rect.width,
      y: rect.top + (cy / vb.height) * rect.height,
    };
  }

  function cardConnectionEndpoint(doc, cardElement, toward) {
    const cardId = cardElement?.dataset?.flowNode;
    const portPoint = cardId ? svgPortClient(doc, cardId) : null;
    if (portPoint) return portPoint;
    const rect = cardElement?.getBoundingClientRect?.();
    return cardEdgePort(rect, toward) || objectAnchor(cardElement, toward);
  }

  function objectAnchor(element, toward, source = false) {
    const rect = element.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    let dx = toward.x - cx;
    let dy = toward.y - cy;
    if (Math.hypot(dx, dy) < .001) { dx = 1; dy = 0; }
    const factor = 1 / Math.max(Math.abs(dx) / Math.max(1, rect.width / 2), Math.abs(dy) / Math.max(1, rect.height / 2));
    const inset = source ? 12 : 0;
    return { x: cx + dx * factor + dx / Math.hypot(dx, dy) * inset, y: cy + dy * factor + dy / Math.hypot(dx, dy) * inset };
  }

  function visibleBox(element) {
    if (!element?.isConnected) return null;
    const rect = element.getBoundingClientRect();
    if (!(rect.width > 0 && rect.height > 0)) return null;
    try {
      const style = root.getComputedStyle?.(element);
      if (style?.display === 'none' || style?.visibility === 'hidden' || Number(style?.opacity) === 0) return null;
    } catch { /* Geometry remains usable when computed styles are unavailable. */ }
    return rect;
  }

  function objectLabel(element, sourceId) {
    const explicit = element?.getAttribute?.('aria-label') || element?.getAttribute?.('title') || element?.dataset?.displayName || element?.dataset?.roleName;
    const shipName = element?.querySelector?.('.vfh-map-ship-name')?.textContent;
    if (shipName?.trim()) return shipName.trim();
    if (explicit?.trim()) return explicit.trim();
    if (sourceId === 'architect:main') return 'Главный корабль';
    if (sourceId === 'sphere:main') return 'Сфера';
    return sourceId.startsWith('hero:') ? 'Персонаж' : 'Корабль';
  }

  function layout(stage) {
    if (!stage?.isConnected) return false;
    let svg = objectLayers.get(stage);
    if (!svg) {
      svg = stage.ownerDocument.createElementNS('http://www.w3.org/2000/svg', 'svg');
      svg.setAttribute('class', 'vfh-object-connections');
      svg.setAttribute('role', 'group');
      svg.setAttribute('aria-label', 'Соединения объектов');
      svg.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;z-index:6;overflow:visible;pointer-events:none;mask:none;-webkit-mask:none';
      stage.append(svg);
      objectLayers.set(stage, svg);
    }
    const view = viewportSize(stage);
    const stageRect = stage.getBoundingClientRect();
    if (!(stageRect.width > 0 && stageRect.height > 0)) return false;
    svg.setAttribute('viewBox', `0 0 ${view.width} ${view.height}`);
    svg.setAttribute('preserveAspectRatio', 'none');
    const sources = objectSources(stage);
    const allElements = new Map(sources);
    allElements.set('architect:main', stage.querySelector('.vfh-console,[data-main-figure],.vfh-center>.vfh-figure'));
    const boxes = new Map();
    const signatureParts = [String(connectionRevision), `${Math.round(stageRect.left)}:${Math.round(stageRect.top)}:${Math.round(stageRect.width)}:${Math.round(stageRect.height)}`];
    for (const [id, element] of allElements) {
      const rect = visibleBox(element);
      if (!rect) { signatureParts.push(`${id}:hidden`); continue; }
      boxes.set(id, rect);
      signatureParts.push(`${id}:${[rect.left, rect.top, rect.width, rect.height].map((value) => Math.round(value * 10) / 10).join(',')}`);
    }
    for (const [sourceId, connection] of connections) {
      const target = connection.target;
      const targetId = target.kind === 'agent' ? target.heroId : target.kind === 'ship' ? target.shipId : target.kind === 'card' ? target.cardId : 'architect:main';
      const element = target.kind === 'card' ? elementForTarget(stage.ownerDocument, target) : allElements.get(targetId) || elementForTarget(stage.ownerDocument, target);
      const rect = visibleBox(element);
      signatureParts.push(`${sourceId}->${targetId}:${rect ? [rect.left, rect.top, rect.width, rect.height].map((value) => Math.round(value * 10) / 10).join(',') : 'hidden'}:${JSON.stringify(connection.waypoints)}`);
    }
    const signature = signatureParts.join('|');
    if (objectLayoutSignatures.get(stage) === signature) return true;
    objectLayoutSignatures.set(stage, signature);
    const reusable = (selector) => {
      const result = new Map();
      for (const node of svg.querySelectorAll(selector)) {
        const id = node.dataset.routeSource;
        if (!result.has(id)) result.set(id, []);
        result.get(id).push(node);
      }
      return result;
    };
    const oldPaths = reusable('.vfh-object-connection[data-route-source]');
    const oldPorts = reusable('.vfh-object-connection-port[data-route-source]');
    const take = (pool, id, tag) => pool.get(id)?.shift() || stage.ownerDocument.createElementNS('http://www.w3.org/2000/svg', tag);
    svg.replaceChildren();
    for (const el of stage.querySelectorAll('[data-link-lit]')) {
      el.removeAttribute('data-link-lit');
      el.style?.removeProperty?.('--vfh-link-color');
    }
    const markLit = (element, color) => {
      if (!element?.setAttribute) return;
      element.setAttribute('data-link-lit', 'true');
      element.style?.setProperty?.('--vfh-link-color', color);
    };
    const addLamp = (x, y, color) => {
      const lamp = stage.ownerDocument.createElementNS('http://www.w3.org/2000/svg', 'circle');
      lamp.setAttribute('class', 'vfh-link-lamp');
      lamp.setAttribute('cx', String(x));
      lamp.setAttribute('cy', String(y));
      lamp.setAttribute('r', '5');
      lamp.setAttribute('fill', color);
      lamp.style.pointerEvents = 'none';
      svg.append(lamp);
    };
    const paintedSources = new Set();
    const well = null;
    const implicitParents = { 'hero:05-evi': 'hero:03-ada', 'hero:03-ada': 'hero:04-ori', 'hero:02-bid': 'hero:05-evi' };
    for (const [sourceId, connection] of connections) {
      if (CARD_ID.test(sourceId)) continue; // Card routes are rendered by the host flow layer.
      if (/^hero:0[678]-/.test(sourceId) && connection.target.kind === 'architect' && !root.VabesHomeLayout?.seat?.(sourceId)) continue;
      if (sourceId === 'hero:04-ori' && connection.target.kind === 'architect' && !connection.waypoints.length && root.VabesHomeLayout?.seat?.(sourceId)) continue;
      if (connection.target.kind === 'agent' && implicitParents[sourceId] === connection.target.heroId && !connection.waypoints.length && root.VabesHomeLayout?.seat?.(sourceId) && root.VabesHomeLayout?.seat?.(connection.target.heroId)) continue;
      const source = sources.get(sourceId);
      const targetElement = elementForTarget(stage.ownerDocument, connection.target);
      const sourceCenter = boxes.get(sourceId);
      const targetCenter = visibleBox(targetElement);
      if (!source || !sourceCenter || !targetCenter || source === targetElement) continue;
      const targetMid = { x: targetCenter.left + targetCenter.width / 2, y: targetCenter.top + targetCenter.height / 2 };
      const sourceMid = { x: sourceCenter.left + sourceCenter.width / 2, y: sourceCenter.top + sourceCenter.height / 2 };
      const coupled = sourceId === 'architect:main' && connection.target.kind === 'architect';
      const floor = coupled ? source.querySelector?.('.vfh-console-floor')?.getBoundingClientRect() : null;
      const start = coupled ? {x:sourceCenter.left+sourceCenter.width/2,y:(floor?.height?floor.bottom:sourceCenter.top+sourceCenter.height*((root.VabesShipModel?.config(root.VabesHomeLayout?.fleet?.main)?.floor||.36)+.04))} : objectAnchor(source, targetMid, true);
      const bridgePorts = connection.target.kind === 'architect' && targetElement?.querySelectorAll ? [...targetElement.querySelectorAll('.vfh-console-port[data-console-port]')].filter(node => !!visibleBox(node)) : [];
      const bridgePort = bridgePorts.length ? bridgePorts.sort((a, b) => {
        const da = a.getBoundingClientRect(), db = b.getBoundingClientRect();
        const ax = da.left + da.width / 2, ay = da.top + da.height / 2, bx = db.left + db.width / 2, by = db.top + db.height / 2;
        const bias = sourceMid.x < targetMid.x ? -1 : 1;
        return Math.hypot(sourceMid.x - ax, sourceMid.y - ay) - Math.hypot(sourceMid.x - bx, sourceMid.y - by) + ((ax - bx) * bias < 0 ? -.01 : .01);
      })[0] : null;
      const end = coupled
        ? targetMid
        : bridgePort ? (() => { const r = bridgePort.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; })()
        : connection.target.kind === 'card' && targetElement
          ? cardConnectionEndpoint(stage.ownerDocument, targetElement, sourceMid)
          : objectAnchor(targetElement, sourceMid);
      const points = [start, ...connection.waypoints.map((point) => ({ x: stageRect.left + point.x * stageRect.width, y: stageRect.top + point.y * stageRect.height })), end]
        .map((point) => ({ x: (point.x - stageRect.left) / stageRect.width * view.width, y: (point.y - stageRect.top) / stageRect.height * view.height }));
      let d = '';
      if (typeof root.VabesRouteGeometry?.path === 'function') {
        try { d = root.VabesRouteGeometry.path(points, { well: coupled ? null : well }) || ''; } catch { /* Keep the local smooth fallback. */ }
      }
      if (!d) {
        const first = points[0];
        d = `M ${first.x} ${first.y}`;
        for (let i = 1; i < points.length; i++) d += ` L ${points[i].x} ${points[i].y}`;
      }
      const path = take(oldPaths, sourceId, 'path');
      path.setAttribute('class', 'vfh-object-connection vfh-route-handle');
      path.setAttribute('d', d);
      path.setAttribute('fill', 'none');
      const agentColor = connection.target.kind === 'agent'
        ? targetElement.dataset.roleColor || targetElement.style?.getPropertyValue?.('--vfh-role-color') || '#9bb5a0'
        : null;
      const look = linkAppearance(sourceId, connection.target, agentColor, source.dataset.pilotId || source.dataset.helperId || '');
      const stroke = look.stroke;
      path.dataset.linkMarker = look.marker || 'other';
      if (connection.target.kind === 'sphere') {
        const defs = stage.ownerDocument.createElementNS('http://www.w3.org/2000/svg', 'defs');
        const gradient = stage.ownerDocument.createElementNS('http://www.w3.org/2000/svg', 'linearGradient');
        const gradientId = `vfh-object-fade-${++routeSequence}`;
        gradient.setAttribute('id', gradientId);
        gradient.setAttribute('gradientUnits', 'userSpaceOnUse');
        gradient.setAttribute('x1', String(points[0].x));
        gradient.setAttribute('y1', String(points[0].y));
        gradient.setAttribute('x2', String((end.x - stageRect.left) / stageRect.width * view.width));
        gradient.setAttribute('y2', String((end.y - stageRect.top) / stageRect.height * view.height));
        for (const [offset, opacity] of [['0%', '1'], ['78%', '.82'], ['100%', '1']]) {
          const stop = stage.ownerDocument.createElementNS('http://www.w3.org/2000/svg', 'stop');
          stop.setAttribute('offset', offset);
          stop.setAttribute('stop-color', stroke);
          stop.setAttribute('stop-opacity', opacity);
          gradient.append(stop);
        }
        defs.append(gradient);
        svg.append(defs);
        path.setAttribute('stroke', `url(#${gradientId})`);
      } else path.setAttribute('stroke', stroke);
      path.setAttribute('stroke-width', '2');
      path.setAttribute('stroke-linecap', 'round');
      path.style.pointerEvents = 'stroke';
      path.dataset.routeSource = sourceId;
      if (selectedSource === sourceId) path.dataset.currentConnection = 'true';
      if(coupled){path.style.opacity='0';path.style.pointerEvents='none';}else{path.style.opacity='';path.style.pointerEvents='stroke';}
      path.setAttribute('tabindex', coupled ? '-1' : '0');
      path.setAttribute('aria-label', `Переместить соединение от ${objectLabel(source, sourceId)}`);
      path.style.stroke = connection.target.kind === 'sphere' ? `url(#vfh-object-fade-${routeSequence})` : stroke;
      path.style.strokeWidth = '2px';
      svg.append(path);
      markLit(source, sourceId.startsWith('hero:') ? CONNECT_LAMP : stroke);
      markLit(targetElement, connection.target.kind === 'agent' ? CONNECT_LAMP : stroke);
      if(!coupled){addLamp(points[0].x, points[0].y, stroke);addLamp(points[points.length - 1].x, points[points.length - 1].y, stroke);}
      if (look.feed && look.marker !== 'reserve') {
        const wave = stage.ownerDocument.createElementNS('http://www.w3.org/2000/svg', 'path');
        wave.setAttribute('class', 'vfh-ship-feed');
        wave.setAttribute('d', d);
        wave.setAttribute('fill', 'none');
        svg.append(wave);
      }
      paintedSources.add(sourceId);
      for (const [element, point] of [[source, start], [targetElement, end]]) {
        if (element.matches?.('.vfh-helper,.vfh-map-ship') || element === source && ['sphere:main', 'architect:main'].includes(sourceId)) {
          const port = take(oldPorts, sourceId, 'circle');
          port.setAttribute('class', 'vfh-object-connection-port vfh-port');
          port.setAttribute('cx', String((point.x - stageRect.left) / stageRect.width * view.width));
          port.setAttribute('cy', String((point.y - stageRect.top) / stageRect.height * view.height));
          port.setAttribute('r', '4');
          port.dataset.routeSource = sourceId;
          port.setAttribute('tabindex', '0');
          port.setAttribute('role', 'button');
          port.setAttribute('aria-label', `Начать соединение: ${objectLabel(element, sourceId)}`);
          port.style.pointerEvents = 'all';
          port.style.fill = '#d7d8c2';
          port.style.fillOpacity = '.86';
          port.style.stroke = 'transparent';
          port.style.strokeWidth = '24px';
          port.style.opacity = '0';
          if (selectedSource === sourceId) port.classList?.add('vfh-route-source-selected');
          svg.append(port);
        }
      }
    }
    for (const [sourceId, source] of sources) {
      if (paintedSources.has(sourceId)) continue;
      const rect = boxes.get(sourceId);
      if (!rect) continue;
      const point = objectAnchor(source, { x: rect.right + 20, y: rect.top + rect.height / 2 }, true);
      const port = take(oldPorts, sourceId, 'circle');
      port.setAttribute('class', 'vfh-object-connection-port vfh-port');
      port.setAttribute('cx', String((point.x - stageRect.left) / stageRect.width * view.width));
      port.setAttribute('cy', String((point.y - stageRect.top) / stageRect.height * view.height));
      port.setAttribute('r', '4');
      port.dataset.routeSource = sourceId;
      port.setAttribute('tabindex', '0');
      port.setAttribute('role', 'button');
      port.setAttribute('aria-label', `Начать соединение: ${objectLabel(source, sourceId)}`);
      port.style.pointerEvents = 'all';
      port.style.fill = '#d7d8c2';
      port.style.fillOpacity = '.86';
      port.style.stroke = 'transparent';
      port.style.strokeWidth = '24px';
      port.style.opacity = '0';
      if (selectedSource === sourceId) port.classList?.add('vfh-route-source-selected');
      svg.append(port);
    }
    return true;
  }

  function startWaypointDrag(event, handle) {
    const sourceId = handle.dataset.sourceId;
    const stage = handle.closest('.vfh-stage');
    if (!stage || !validSource(sourceId)) return;
    let waypointId = handle.dataset.waypointId;
    if (!waypointId && handle.dataset.midInsert === '1') {
      const inserted = insertWaypoint(sourceId, stagePoint(event, stage));
      waypointId = inserted.waypoints?.at?.(-1)?.id || inserted.waypoints?.[inserted.waypoints.length - 1]?.id;
      if (waypointId) handle.dataset.waypointId = waypointId;
      delete handle.dataset.midInsert;
    }
    const points = getWaypoints(sourceId);
    if (!waypointId || !points.some((point) => point.id === waypointId)) return;
    activeWaypointDrag = { sourceId, waypointId, stage, pointerId: event.pointerId, points, handle, moved: false, clientX: event.clientX, clientY: event.clientY };
    handle.setPointerCapture?.(event.pointerId);
    event.preventDefault();
    event.stopPropagation();
  }

  function moveWaypointDrag(event) {
    const drag = activeWaypointDrag;
    if (!drag || event.pointerId !== drag.pointerId) return false;
    if (Math.hypot(event.clientX - drag.clientX, event.clientY - drag.clientY) > 3) drag.moved = true;
    if (drag.moved) {
      const point = protectPoint(stagePoint(event, drag.stage), drag.stage);
      const item = drag.points.find((waypoint) => waypoint.id === drag.waypointId);
      if (item) {
        item.x = point.x;
        item.y = point.y;
        const view = viewportSize(drag.stage);
        drag.handle.setAttribute('cx', String(point.x * view.width));
        drag.handle.setAttribute('cy', String(point.y * view.height));
        // Live-bend the painted path with the handle (n8n-style).
        connections.set(drag.sourceId, { ...(connections.get(drag.sourceId) || { target: { kind: 'auto' } }), waypoints: drag.points.map(copyPoint) });
        connectionRevision++;
        layout(drag.stage);
        const live = drag.stage.querySelector(`.vfh-waypoint-handle[data-waypoint-id="${drag.waypointId}"]`);
        if (live) drag.handle = live;
      }
    }
    event.preventDefault();
    return true;
  }

  function finishWaypointDrag(event) {
    const drag = activeWaypointDrag;
    if (!drag || event.pointerId !== drag.pointerId) return false;
    activeWaypointDrag = null;
    if (drag.moved) setWaypoints(drag.sourceId, drag.points);
    else renderAllHandles();
    event.preventDefault();
    event.stopPropagation();
    return true;
  }

  function contextMenu(event) {
    const handle = event.target.closest?.('.vfh-waypoint-handle[data-source-id][data-waypoint-id]');
    if (!handle) {
      const edge = event.target.closest?.('.vfh-route-handle[data-route-source]');
      if (!edge) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      const doc = edge.ownerDocument;
      doc.querySelector('.vfh-disconnect-menu')?.remove();
      const menu = doc.createElement('div');
      menu.className = 'vfh-disconnect-menu';
      menu.style.cssText = `position:fixed;z-index:20000;left:${Math.max(8, Math.min(event.clientX, (root.innerWidth || 800) - 210))}px;top:${Math.max(8, Math.min(event.clientY, (root.innerHeight || 600) - 60))}px;padding:6px;background:#241c25;border:1px solid #bda57a;border-radius:10px`;
      const button = doc.createElement('button');
      button.textContent = 'Удалить связь';
      button.style.cssText = 'font:13px Segoe UI;color:#f4e6d0;background:transparent;border:0;padding:10px;cursor:pointer';
      button.onclick = () => { disconnect(edge.dataset.routeSource); menu.remove(); doc.removeEventListener('pointerdown', dismiss, true); };
      menu.append(button);doc.body.append(menu);button.focus();
      const dismiss = e => { if (!menu.contains(e.target)) { menu.remove(); doc.removeEventListener('pointerdown', dismiss, true); } };
      doc.addEventListener('pointerdown', dismiss, true);
      menu.addEventListener('keydown', e => { if (e.key === 'Escape') { menu.remove();doc.removeEventListener('pointerdown', dismiss, true); } });
      return;
    }
    removeWaypoint(handle.dataset.sourceId, handle.dataset.waypointId);
    event.preventDefault();
    event.stopPropagation();
  }

  function armClickSuppression(target, sourceId = null) {
    if (suppressClickListener) root.removeEventListener?.('click', suppressClickListener, true);
    suppressClickListener = (event) => {
      const clicked = closestTarget(event.target);
      const routeSource = event.target.closest?.('[data-route-source]')?.dataset.routeSource;
      const matchesTarget = clicked && target && clicked.kind === target.kind && (clicked.shipId || clicked.heroId || clicked.cardId || clicked.kind) === (target.shipId || target.heroId || target.cardId || target.kind);
      const matchesSource = sourceId && routeSource === sourceId;
      const matches = matchesTarget || matchesSource;
      if (matches) {
        event.preventDefault();
        event.stopImmediatePropagation?.();
        suppressNextClick = false;
      }
      root.removeEventListener?.('click', suppressClickListener, true);
      suppressClickListener = null;
    };
    root.addEventListener?.('click', suppressClickListener, true);
  }

  function sourceForMenu(menu) {
    const raw = menu.dataset.connectorSource || menu.getAttribute('data-connector-source') || menu.dataset.agentMenu || menu.getAttribute('data-agent-menu') || menu.closest('[data-flow-node]')?.dataset.flowNode;
    return validSource(raw) ? raw : null;
  }

  function cardValue(cardId) { return 'card:' + encodeURIComponent(cardId); }

  function addMenuControl(menu) {
    if (wiredMenus.has(menu)) return;
    const sourceId = sourceForMenu(menu);
    if (!sourceId) return;
    wiredMenus.add(menu);
    const doc = menu.ownerDocument;
    const field = doc.createElement('fieldset');
    field.className = 'vfh-connection-control';
    const legend = doc.createElement('legend');
    legend.textContent = 'Подключить к';
    const select = doc.createElement('select');
    select.setAttribute('aria-label', 'Подключить к');
    const choices = [['none', 'Без связи'], ['', 'Авто'], ['architect', 'Главный корабль']];
    for (const ship of doc.querySelectorAll('.vfh-map-ship[data-ship-id]')) {
      if (SHIP_ID.test(ship.dataset.shipId)) choices.push([ship.dataset.shipId, ship.querySelector('.vfh-map-ship-name')?.textContent || ship.getAttribute('aria-label') || ship.dataset.shipId]);
    }
    for (const helper of doc.querySelectorAll('.vfh-helper[data-helper-id]')) {
      const raw = helper.dataset.helperId;
      const heroId = raw.startsWith('hero:') ? raw : `hero:${raw}`;
      if (HERO_ID.test(heroId) && heroId !== sourceId) choices.push([`agent:${encodeURIComponent(heroId)}`, helper.getAttribute('aria-label') || heroId]);
    }
    for (const card of doc.querySelectorAll('.vfh-node[data-flow-node]')) {
      const cardId = card.dataset.flowNode;
      if (validSource(cardId) && cardId !== sourceId) choices.push([cardValue(cardId), card.querySelector('.vfh-node-name')?.textContent || cardId]);
    }
    for (const [value, label] of choices) {
      const option = doc.createElement('option');
      option.value = value;
      option.textContent = label;
      select.append(option);
    }
    const current = get(sourceId);
    select.value = isDisconnected(sourceId) ? 'none' : !current || current.kind === 'auto' ? '' : current.kind === 'ship' ? current.shipId : current.kind === 'agent' ? `agent:${encodeURIComponent(current.heroId)}` : current.kind === 'card' ? cardValue(current.cardId) : current.kind;
    select.addEventListener('change', () => {
      if (select.value === 'none') disconnect(sourceId);
      else if (!select.value) set(sourceId, null);
      else if (select.value === 'architect') set(sourceId, { kind: select.value });
      else if (select.value.startsWith('card:')) set(sourceId, { kind: 'card', cardId: decodeURIComponent(select.value.slice(5)) });
      else if (select.value.startsWith('agent:')) set(sourceId, { kind: 'agent', heroId: decodeURIComponent(select.value.slice(6)) });
      else set(sourceId, { kind: 'ship', shipId: select.value });
    });
    field.append(legend, select);
    menu.append(field);
  }

  function inspectMenus(node, doc) {
    if (node?.nodeType === 1 && node.matches?.('.vfh-agent-menu[data-agent-menu]')) addMenuControl(node);
    for (const menu of node?.querySelectorAll?.('.vfh-agent-menu[data-agent-menu]') || []) addMenuControl(menu);
    if (node === doc) for (const menu of doc.querySelectorAll('.vfh-agent-menu[data-agent-menu]')) addMenuControl(menu);
  }

  function init(doc = root.document) {
    if (initialized || !doc) return false;
    initialized = true;
    const style = doc.createElement('style');
    style.dataset.homeConnectionsStyle = '';
    // n8n-simple: thin hit targets, small bend dots sitting on the stroke.
    style.textContent = '.vfh-route-handle[data-route-source]{fill:none;stroke:transparent;stroke-width:12px;pointer-events:stroke;cursor:crosshair;vector-effect:non-scaling-stroke}.vfh-port[data-route-source]{cursor:crosshair;touch-action:none;pointer-events:all;stroke:transparent;stroke-width:14px;vector-effect:non-scaling-stroke}.vfh-object-connection-port{fill:#d7d8c2;stroke:#181b18;stroke-width:1.5;cursor:crosshair}.vfh-object-connection-port:hover,.vfh-object-connection-port.vfh-route-source-selected{fill:#fff0bd}.vfh-connection-waypoints{overflow:visible}.vfh-waypoint-handle{fill:#f2c75f;stroke:#1a1c18;stroke-width:1;pointer-events:all;cursor:grab}.vfh-waypoint-handle:hover,.vfh-waypoint-handle:focus-visible{fill:#ffe08a;stroke:#fff}.vfh-route-drop-candidate{outline:2px solid #f0d397!important;outline-offset:2px}.vfh-connection-control{border:1px solid #8d805d66;border-radius:8px;margin:12px 0;padding:6px 9px}.vfh-connection-control legend{color:#d9c99f;padding:0 4px}.vfh-connection-control select{width:100%;padding:8px;background:#171b16;border:1px solid #646951;color:inherit;border-radius:7px}.vfh-link-template{padding:7px 9px;border:1px solid #786c4f;border-radius:8px;background:#22251f;color:#eee5d2;font:11px Inter,sans-serif;max-width:160px}';
    style.textContent += '.vfh-stage .vfh-port{opacity:0!important;filter:none!important;transition:opacity .12s}.vfh-stage .vfh-port:hover,.vfh-stage .vfh-port:focus-visible,.vfh-stage .vfh-port.vfh-route-source-selected,.vfh-stage .vfh-port[data-lit=true]{opacity:.92!important}';
    style.textContent += '.vfh-stage[data-connection-armed] [data-ship-reactor],.vfh-stage[data-connection-armed] .vfh-ship-reactor,.vfh-stage[data-connection-armed] .vfh-owl-sphere,.vfh-stage[data-connection-armed] .vfh-owl-sphere--fire,.vfh-stage[data-connection-armed] [data-ship-fire-sphere]{pointer-events:none!important}';
    style.textContent += '.vfh-stage[data-connection-armed] :is(.vfh-map-ship,.vfh-console-hit,.vfh-console){outline:1px solid #b9d9df88;outline-offset:3px}.vfh-stage[data-connection-armed] [data-active-connection-source=true]{outline:2px solid #eed495!important}.vfh-armed-preview{position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:7;overflow:visible}.vfh-armed-preview path{fill:none;stroke-width:2;stroke-linecap:round}';
    style.textContent += '.vfh-link-lamp{filter:drop-shadow(0 0 7px currentColor);animation:vfh-link-lamp-pulse 2.2s ease-in-out infinite;pointer-events:none}@keyframes vfh-link-lamp-pulse{0%,100%{opacity:.65}50%{opacity:1}}';
    style.textContent += '.vfh-node[data-link-lit=true],.vfh-map-ship[data-link-lit=true]{outline:1px solid color-mix(in srgb,var(--vfh-link-color,#6dffa8) 55%,transparent);outline-offset:3px}';
    style.textContent += '.vfh-legend span[data-link-marker]:before{background:var(--vfh-legend-dot,var(--vfh-blue))!important;border-radius:1px;width:10px;height:2px;vertical-align:3px}';
    style.textContent += '.vfh-map-ship.vfh-route-drop-candidate,.vfh-console.vfh-route-drop-candidate{outline:2px solid #f1d29b!important;outline-offset:5px;box-shadow:0 0 28px #82cfc966;animation:vfh-connection-target 1.3s ease-in-out infinite}.vfh-map-ship.vfh-route-drop-candidate:after,.vfh-console.vfh-route-drop-candidate:after{content:"Соединить";position:absolute;left:50%;top:75%;transform:translateX(-50%);padding:6px 10px;background:#171b1cf0;border:1px solid #d8bb88;border-radius:8px;color:#f4dfbf;font:12px Segoe UI;pointer-events:none;z-index:10}@keyframes vfh-connection-target{50%{box-shadow:0 0 40px #82cfc999}}@media(prefers-reduced-motion:reduce){.vfh-route-drop-candidate{animation:none!important}}';
    doc.head?.append(style);

    function mountTemplateSelect() {
      const tools = doc.querySelector('.vfh-layout-tools');
      if (!tools || tools.querySelector('[data-link-template]')) return;
      const select = doc.createElement('select');
      select.className = 'vfh-link-template';
      select.dataset.linkTemplate = '';
      select.setAttribute('aria-label', 'Шаблон связи');
      const blank = doc.createElement('option');
      blank.value = '';
      blank.textContent = 'Шаблон связи';
      select.append(blank);
      for (const item of LINK_TEMPLATES) {
        const option = doc.createElement('option');
        option.value = item.id;
        option.textContent = item.ru;
        select.append(option);
      }
      select.addEventListener('change', () => {
        const sourceId = selectedSource || [...connections.keys()][0];
        if (sourceId && select.value) applyTemplate(sourceId, select.value, doc.querySelector('.vfh-stage'));
        select.value = '';
      });
      tools.append(select);
    }
    mountTemplateSelect();
    doc.addEventListener('vabes-home-layout', mountTemplateSelect);

    let armedVisual = null;
    function markCurrent(sourceId, stage) {
      for (const path of stage.querySelectorAll('.vfh-object-connection[data-route-source]')) {
        if (path.dataset.routeSource === sourceId) path.dataset.currentConnection = 'true';
        else delete path.dataset.currentConnection;
      }
      renderStageHandles(stage);
    }
    function clearArmed() {
      const armed = armedVisual;
      if (armed) {
        armed.candidate?.classList?.remove('vfh-route-drop-candidate');
        armed.source?.removeAttribute('data-active-connection-source');
        armed.stage.removeAttribute('data-connection-armed');
        armed.svg.remove();
        for (const path of armed.stage.querySelectorAll('.vfh-object-connection[data-current-connection]')) delete path.dataset.currentConnection;
        renderStageHandles(armed.stage);
        armedVisual = null;
      }
      selectedSource = null;
    }
    function drawArmed(x, y) {
      const armed = armedVisual;
      if (!armed) return;
      const target = targetAt(armed.stage.ownerDocument, x, y);
      const valid = validPreviewTarget(armed.sourceId, target) ? target : null;
      const candidate = valid ? elementForTarget(doc, valid) : null;
      if (armed.candidate !== candidate) {
        armed.candidate?.classList?.remove('vfh-route-drop-candidate');
        candidate?.classList?.add('vfh-route-drop-candidate');
        armed.candidate = candidate;
      }
      const end = valid ? candidateEndpoint({ port: { ownerDocument: doc }, sourceClient: armed.origin }, valid, x, y) : { x, y };
      const start = viewPoint(armed.origin.x, armed.origin.y, armed.stage), finish = viewPoint(end.x, end.y, armed.stage), dx = finish.x - start.x;
      armed.path.setAttribute('d', `M ${start.x} ${start.y} C ${start.x + dx * .4} ${start.y}, ${finish.x - dx * .28} ${finish.y}, ${finish.x} ${finish.y}`);
      armed.path.setAttribute('stroke', valid ? '#86c8f5' : '#86c8f5');
    }
    function armHull(element, event) {
      const stage = element.closest('.vfh-stage');
      if (!stage || stage.dataset.mapGesture === 'drag') return false;
      const sourceId = element.dataset.shipId || 'architect:main';
      if (!validSource(sourceId)) return false;
      if (armedVisual?.sourceId === sourceId) { clearArmed(); return true; }
      clearArmed();
      const rect = element.getBoundingClientRect(), origin = { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 }, view = viewportSize(stage);
      const svg = doc.createElementNS('http://www.w3.org/2000/svg', 'svg');
      svg.setAttribute('class', 'vfh-armed-preview');
      svg.setAttribute('viewBox', `0 0 ${view.width} ${view.height}`);
    svg.setAttribute('preserveAspectRatio', 'none');
      svg.setAttribute('aria-hidden', 'true');
      const path = doc.createElementNS(svg.namespaceURI, 'path');
      svg.append(path);stage.append(svg);
      selectedSource = sourceId;
      stage.dataset.connectionArmed = sourceId;
      element.dataset.activeConnectionSource = 'true';
      armedVisual = { sourceId, source: element, stage, origin, svg, path, candidate: null };
      markCurrent(sourceId, stage);
      const sphere = stage.querySelector('[data-owl-sphere]')?.getBoundingClientRect();
      const toward = sphere ? { x: sphere.left + sphere.width / 2 - origin.x, y: sphere.top + sphere.height / 2 - origin.y } : { x: 0, y: 1 };
      const length = Math.hypot(toward.x, toward.y) || 1;
      // Preview appears only once the pointer moves toward a destination.
      path.setAttribute('d', '');
      return true;
    }

    function pointerDown(event) {
      if (event.button !== 0 || event.ctrlKey || event.metaKey || activeDrag || activeWaypointDrag) return;
      if (selectedSource) {
        const target = closestTarget(event.target);
        if (validPreviewTarget(selectedSource, target)) {
          const sourceId = selectedSource;
          const result = set(sourceId, target.kind === 'agent' ? { kind: 'agent', heroId: target.heroId } : target);
          if (result.ok) {
            clearArmed();
            for (const port of doc.querySelectorAll('.vfh-object-connection-port.vfh-route-source-selected')) port.classList?.remove('vfh-route-source-selected');
            armClickSuppression(target);
            event.preventDefault();
            event.stopPropagation();
            return;
          }
        }
      }
      const handle = event.target.closest?.('.vfh-waypoint-handle[data-source-id][data-waypoint-id]');
      if (handle) { startWaypointDrag(event, handle); return; }
      const port = event.target.closest?.('.vfh-port[data-route-source]');
      if (port) startConnectionDrag(event, port);
    }
    function pointerMove(event) {
      if (moveWaypointDrag(event)) return;
      if (armedVisual && !activeDrag) drawArmed(event.clientX, event.clientY);
      if (!activeDrag || event.pointerId !== activeDrag.pointerId) return;
      drawDrag(event);
      event.preventDefault();
    }
    function pointerUp(event) {
      if (finishWaypointDrag(event)) return;
      finishConnectionDrag(event);
    }
    function pointerCancel(event) {
      if (activeWaypointDrag && event.pointerId === activeWaypointDrag.pointerId) {
        activeWaypointDrag = null;
        renderAllHandles();
      }
      if (activeDrag && event.pointerId === activeDrag.pointerId) cancelDrags();
    }
  function click(event) {
    const stage = event.target.closest?.('.vfh-stage');
    if (stage?.dataset.mapGesture === 'drag') { delete stage.dataset.mapGesture; return; }
    if (suppressNextClick) { suppressNextClick = false; return; }
    const edge = event.target.closest?.('.vfh-route-handle[data-route-source]');
    if (stage && edge && !event.target.closest?.('.vfh-port,.vfh-waypoint-handle')) {
      const point = stagePoint(event, stage);
      insertWaypoint(edge.dataset.routeSource, point, routeBendIndex(edge, stage, point));
      event.preventDefault();
      event.stopPropagation();
      return;
    }
    const sourcePort = event.target.closest?.('.vfh-object-connection-port[data-route-source]');
    if (sourcePort) {
      for (const port of event.target.ownerDocument.querySelectorAll('.vfh-object-connection-port.vfh-route-source-selected')) port.classList?.remove('vfh-route-source-selected');
      selectedSource = selectedSource === sourcePort.dataset.routeSource ? null : sourcePort.dataset.routeSource;
      if (selectedSource) sourcePort.classList?.add('vfh-route-source-selected');
      event.preventDefault();
      event.stopPropagation();
      return;
    }
    const hull = event.target.closest?.('.vfh-map-ship[data-ship-id],.vfh-console-hit');
    if (hull && !event.target.closest?.('.vfh-helper[data-helper-id]') && (!selectedSource || armedVisual?.source === hull)) {
      armHull(hull, event);event.preventDefault();event.stopPropagation();return;
    }
    if (!selectedSource) return;
    const target = closestTarget(event.target);
    if (!validPreviewTarget(selectedSource, target)) { if(armedVisual)clearArmed();return; }
    set(selectedSource, target.kind === 'agent' ? { kind: 'agent', heroId: target.heroId } : target);
    clearArmed();
    for (const port of event.target.ownerDocument.querySelectorAll('.vfh-object-connection-port.vfh-route-source-selected')) port.classList?.remove('vfh-route-source-selected');
    event.preventDefault();
    event.stopPropagation();
  }
  function keyDown(event) {
    if (event.key === 'Escape') {
      clearArmed();
      for (const port of event.target.ownerDocument?.querySelectorAll?.('.vfh-object-connection-port.vfh-route-source-selected') || []) port.classList?.remove('vfh-route-source-selected');
      cancelDrags();
      return;
    }
    if (event.key !== ' ' && event.key !== 'Enter') return;
    const hull = event.target.closest?.('.vfh-map-ship[data-ship-id],.vfh-console-hit');
    if (hull) { if(selectedSource){const target=closestTarget(hull);if(validPreviewTarget(selectedSource,target))set(selectedSource,target);clearArmed();}else armHull(hull,event);event.preventDefault();return; }
    const sourcePort = event.target.closest?.('.vfh-object-connection-port[data-route-source]');
    if (!sourcePort) return;
    selectedSource = sourcePort.dataset.routeSource;
    sourcePort.classList?.add('vfh-route-source-selected');
    event.preventDefault();
  }
    function resize() { renderAllHandles(); }
    doc.addEventListener('pointerdown', pointerDown, true);
    doc.addEventListener('pointermove', pointerMove, true);
    doc.addEventListener('pointerup', pointerUp, true);
    doc.addEventListener('pointercancel', pointerCancel, true);
    doc.addEventListener('contextmenu', contextMenu, true);
    doc.addEventListener('click', click, true);
    doc.addEventListener('keydown', keyDown, true);
    root.addEventListener?.('resize', resize);
    inspectMenus(doc, doc);
    if (typeof root.MutationObserver === 'function' && doc.documentElement) {
      observer = new root.MutationObserver((records) => {
        for (const record of records) for (const node of record.addedNodes) {
          inspectMenus(node, doc);
          if (node.matches?.('.vfh-stage,.vfh-route-handle[data-route-source],.vfh-port[data-route-source]')) renderStageHandles(node.closest?.('.vfh-stage') || node);
          const nestedStage = node.querySelector?.('.vfh-stage');
          if (nestedStage) renderStageHandles(nestedStage);
        }
      });
      observer.observe(doc.documentElement, { childList: true, subtree: true });
    }
    renderAllHandles();
    api._destroy = () => {
      clearArmed();
      cancelDrags();
      observer?.disconnect();
      observer = null;
      doc.removeEventListener('pointerdown', pointerDown, true);
      doc.removeEventListener('pointermove', pointerMove, true);
      doc.removeEventListener('pointerup', pointerUp, true);
      doc.removeEventListener('pointercancel', pointerCancel, true);
      doc.removeEventListener('contextmenu', contextMenu, true);
      doc.removeEventListener('click', click, true);
      doc.removeEventListener('keydown', keyDown, true);
      if (suppressClickListener) root.removeEventListener?.('click', suppressClickListener, true);
      suppressClickListener = null;
      root.removeEventListener?.('resize', resize);
      for (const svg of handleLayers.values()) svg.remove();
      handleLayers.clear();
      style.remove();
      initialized = false;
    };
    return true;
  }

  function routeBendIndex(edge, stage, point) {
    if (typeof edge?.getTotalLength !== 'function' || typeof edge.getPointAtLength !== 'function') return undefined;
    let length = 0;
    try { length = Number(edge.getTotalLength()); } catch { return undefined; }
    if (!(length > 0)) return undefined;
    const view = viewportSize(stage);
    const click = { x: point.x * view.width, y: point.y * view.height };
    const samples = 32;
    const sample = (t) => {
      try { return edge.getPointAtLength(length * t); } catch { return null; }
    };
    let bestT = 0;
    let bestD = Infinity;
    for (let i = 0; i <= samples; i++) {
      const at = sample(i / samples);
      if (!at) return undefined;
      const distance = Math.hypot(at.x - click.x, at.y - click.y);
      if (distance < bestD) { bestD = distance; bestT = i / samples; }
    }
    const marks = getWaypoints(edge.dataset.routeSource).map((wp) => {
      let mark = 0;
      let dist = Infinity;
      for (let i = 0; i <= samples; i++) {
        const at = sample(i / samples);
        const distance = Math.hypot(at.x - wp.x * view.width, at.y - wp.y * view.height);
        if (distance < dist) { dist = distance; mark = i / samples; }
      }
      return mark;
    });
    let index = marks.length;
    for (let i = 0; i < marks.length; i++) if (bestT < marks[i]) { index = i; break; }
    return index;
  }

  const api = { get, getConnection, snapshot, restore, waypoints: getWaypoints, getWaypoints, set, disconnect, isDisconnected, setWaypoints, insertWaypoint, moveWaypoint, removeWaypoint, clear, layout, init, linkAppearance, markers: LINK_MARKERS, templates: LINK_TEMPLATES, applyTemplate, storageKey: STORAGE_KEY, cardEdgePort, svgPortClient, cardConnectionEndpoint };
  load();
  root.VabesHomeConnections = api;
  if (root.document?.createElement) init(root.document);
})(globalThis);

