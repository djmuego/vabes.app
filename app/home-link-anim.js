/* KEY feature: social comedy packets ride real map links. Skeleton actions only — skins stay elsewhere. */
(() => {
  'use strict';
  if (globalThis.VabesHomeLinkAnim) return;

  const STORAGE = 'vabes.home.link-anim.v1';
  const MAX_FLIGHT = 10;
  const HERO = /^hero:[A-Za-z0-9-]{1,64}$/;
  const SHIP = /^ship:[A-Za-z0-9-]{1,64}$/;
  const SOURCE = /^(?:hero:[A-Za-z0-9-]{1,64}|ship:[A-Za-z0-9-]{1,64}|architect:main|project:[A-Za-z0-9._:|+/-]{1,128}|provider:[A-Za-z0-9._:|+/-]{1,128}|lane:[A-Za-z0-9._:|+/-]{1,128})$/;
  const BURSTS = Object.freeze({
    argue: Object.freeze(['Эй!', 'Ха!', 'Ага!', 'Ну-ка!']),
    fun: Object.freeze(['Хаха', 'Гы!', 'Ух!', 'Круто']),
    tease: Object.freeze(['Кеке', 'Ой!', 'Лол', 'Пф!']),
    dance: Object.freeze(['Диско', 'Опа!', 'Вау', 'Йе!']),
  });

  const clamp = (n, a, b) => Math.max(a, Math.min(b, Number(n) || 0));
  const copy = (p) => (p && Number.isFinite(p.x) && Number.isFinite(p.y) ? { x: p.x, y: p.y } : null);

  function kindsFromSkeleton() {
    const social = globalThis.VabesAgentSkeleton?.social || ['argue', 'fun', 'tease', 'dance'];
    const map = {};
    for (const id of social) {
      const item = globalThis.VabesAgentSkeleton?.action?.(id) || { id, cue: id, ms: 4000 };
      const colors = { argue: '#ff6b5c', fun: '#6dffa8', tease: '#ffd24a', dance: '#7ecbff' };
      map[id] = Object.freeze({
        id,
        ru: item.ru || id,
        en: item.en || id,
        color: colors[id] || '#ffe08a',
        cue: item.cue || id,
        ms: item.ms || 4000,
        intensity: item.intensity || 1,
      });
    }
    return Object.freeze(map);
  }

  function readEnabled() {
    try {
      const raw = globalThis.localStorage?.getItem(STORAGE);
      if (raw == null) return true;
      return raw !== '0' && raw !== 'false';
    } catch {
      return true;
    }
  }

  function writeEnabled(value) {
    try {
      globalThis.localStorage?.setItem(STORAGE, value ? '1' : '0');
      return true;
    } catch {
      return false;
    }
  }

  function elementFor(stage, id) {
    if (!stage || !SOURCE.test(id)) return null;
    if (id === 'architect:main') return stage.querySelector('.vfh-console,[data-main-figure],.vfh-center>.vfh-figure');
    if (id === 'sphere:main') return stage.querySelector('[data-owl-sphere]');
    if (SHIP.test(id)) return [...stage.querySelectorAll('.vfh-map-ship[data-ship-id]')].find((n) => n.dataset.shipId === id) || null;
    if (/^(?:project:|provider:|lane:)/.test(id)) return [...stage.querySelectorAll('.vfh-node[data-flow-node]')].find((n) => n.dataset.flowNode === id) || null;
    const raw = id.slice(5);
    return [...stage.querySelectorAll('.vfh-helper[data-helper-id]')].find((n) => n.dataset.helperId === raw || n.dataset.helperId === id) || null;
  }

  function resolveTargetId(target) {
    if (!target || target.kind === 'auto') return null;
    if (target.kind === 'sphere') return 'sphere:main';
    if (target.kind === 'architect') return 'architect:main';
    if (target.kind === 'agent' && HERO.test(target.heroId)) return target.heroId;
    if (target.kind === 'ship' && SHIP.test(target.shipId)) return target.shipId;
    if (target.kind === 'card' && target.cardId) return target.cardId;
    return null;
  }

  function centerOf(el, stage) {
    const a = stage.getBoundingClientRect();
    const r = el?.getBoundingClientRect?.();
    if (!a.width || !r?.width) return null;
    return { x: (r.left + r.width / 2 - a.left) / a.width, y: (r.top + r.height / 2 - a.top) / a.height };
  }

  function linkedTarget(sourceId) {
    return resolveTargetId(globalThis.VabesHomeConnections?.get?.(sourceId));
  }

  function wirePoints(fromId, toId, stage) {
    const start = centerOf(elementFor(stage, fromId), stage);
    const end = centerOf(elementFor(stage, toId), stage);
    if (!start || !end) return null;
    const bends = waypoints(fromId);
    if (bends.length) return [start, ...bends, end];
    return [start, end];
  }

  function visibleRoutePoints(fromId, toId, stage) {
    if (!stage || globalThis.VabesHomeConnections?.isDisconnected?.(fromId)) return null;
    const forward = linkedTarget(fromId) === toId, reverse = linkedTarget(toId) === fromId;
    if (!forward && !reverse) return null;
    const sourceId = forward ? fromId : toId;
    const route = [...stage.querySelectorAll('path[data-route-source],path[data-flow-route]')].find(n => (n.dataset.routeSource || n.dataset.flowRoute) === sourceId && n.style.display !== 'none' && n.getTotalLength?.() > 0);
    if (!route || !route.getScreenCTM) return null;
    const box = stage.getBoundingClientRect(), matrix = route.getScreenCTM(), length = route.getTotalLength();
    if (!box.width || !box.height || !matrix) return null;
    return Array.from({length:81}, (_, i) => { const at=route.getPointAtLength(length*(forward?i/80:1-i/80));return {x:(matrix.a*at.x+matrix.c*at.y+matrix.e-box.left)/box.width,y:(matrix.b*at.x+matrix.d*at.y+matrix.f-box.top)/box.height}; });
  }

  function waypoints(sourceId) {
    return (globalThis.VabesHomeConnections?.waypoints?.(sourceId) || []).map(copy).filter(Boolean);
  }

  function sample(points, t) {
    if (!points.length) return null;
    if (points.length === 1) return copy(points[0]);
    const u = clamp(t, 0, 1) * (points.length - 1);
    const i = Math.min(points.length - 2, Math.floor(u));
    const f = u - i;
    const a = points[i];
    const b = points[i + 1];
    return { x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f };
  }

  function poseActor(id, kind, stage) {
    const pose = globalThis.VabesAgentSkeleton?.skinSafePose?.(kind.id) || kind;
    const heroKey = HERO.test(id) ? id : null;
    if (heroKey) globalThis.VabesAgentSettings?.cue?.(heroKey, pose.cue, pose.ms);
    globalThis.document?.dispatchEvent?.(new CustomEvent('vabes-home-agent-cue', {
      detail: { heroId: heroKey || id, action: pose.cue, ms: pose.ms, skeleton: kind.id },
    }));
    const node = elementFor(stage, id);
    if (!node) return;
    node.dataset.linkAnim = kind.id;
    node.dataset.skeletonAction = kind.id;
    node.dataset.visitGesture = pose.cue === 'whip' ? 'whip' : pose.cue === 'boxing' ? 'whip' : 'inspect';
    node.style.setProperty('--vfh-link-anim', kind.color);
    globalThis.setTimeout?.(() => {
      if (node.dataset.linkAnim === kind.id) {
        delete node.dataset.linkAnim;
        delete node.dataset.skeletonAction;
        delete node.dataset.visitGesture;
        node.style.removeProperty('--vfh-link-anim');
      }
    }, pose.ms);
  }

  function mount(stage, options = {}) {
    if (!stage?.isConnected) return null;
    const doc = stage.ownerDocument;
    const reduced = doc.defaultView?.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches === true;
    let enabled = options.enabled != null ? !!options.enabled : readEnabled();
    let dead = false;
    let lastNow = 0;
    let nextAmbient = 0;
    let seq = 0;
    let replyQueue = [];
    const flights = [];
    const KINDS = kindsFromSkeleton();
    const KIND_IDS = Object.keys(KINDS);

    const layer = doc.createElementNS('http://www.w3.org/2000/svg', 'svg');
    layer.setAttribute('class', 'vfh-link-anim');
    layer.setAttribute('aria-hidden', 'true');
    layer.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:8;overflow:visible';
    stage.append(layer);

    const labels = doc.createElement('div');
    labels.className = 'vfh-link-anim-labels';
    labels.setAttribute('aria-hidden', 'true');
    labels.style.cssText = 'position:absolute;inset:0;pointer-events:none;z-index:9;overflow:hidden';
    stage.append(labels);

    const style = doc.createElement('style');
    style.textContent = [
      '.vfh-link-anim-packet{filter:drop-shadow(0 0 7px currentColor)}',
      '.vfh-link-anim-trail{opacity:.35}',
      '.vfh-link-anim-label{position:absolute;transform:translate(-50%,-120%);font:700 13px/1 "JetBrains Mono",monospace;letter-spacing:.04em;text-shadow:0 0 8px #000c;pointer-events:none;animation:vfh-link-pop .55s ease-out both}',
      '@keyframes vfh-link-pop{from{opacity:0;transform:translate(-50%,-80%) scale(.6)}to{opacity:1;transform:translate(-50%,-120%) scale(1)}}',
      '.vfh-helper[data-link-anim],.vfh-map-ship[data-link-anim]{transition:filter .2s}',
      '.vfh-helper[data-link-anim=argue],.vfh-map-ship[data-link-anim=argue]{filter:drop-shadow(0 0 12px #ff6b5ccc) saturate(1.25)}',
      '.vfh-helper[data-link-anim=fun],.vfh-map-ship[data-link-anim=fun]{filter:drop-shadow(0 0 12px #6dffa8cc) saturate(1.2)}',
      '.vfh-helper[data-link-anim=tease],.vfh-map-ship[data-link-anim=tease]{filter:drop-shadow(0 0 12px #ffd24acc) saturate(1.25)}',
      '.vfh-helper[data-link-anim=dance],.vfh-map-ship[data-link-anim=dance]{filter:drop-shadow(0 0 14px #7ecbffcc) saturate(1.3)}',
      '@media(prefers-reduced-motion:reduce){.vfh-link-anim,.vfh-link-anim-labels{display:none!important}}',
    ].join('');
    doc.head.append(style);

    function routePoints(fromId, toId) {
      return visibleRoutePoints(fromId, toId, stage);
    }

    function onConnection(event) {
      const sourceId = event?.detail?.sourceId;
      const target = event?.detail?.target;
      if (!sourceId || !SOURCE.test(sourceId)) return;
      const toId = resolveTargetId(target) || linkedTarget(sourceId);
      if (!toId) return;
      const kind = globalThis.VabesAgentSkeleton?.socialCycle?.(seq++) || KIND_IDS[seq % KIND_IDS.length];
      send({ from: sourceId, to: toId, kind, at: lastNow || performance.now?.() });
      const screen = stage.querySelector('[data-sphere-screen]');
      if (screen && target?.kind === 'sphere') screen.dataset.connectionConfirmed = sourceId;
    }


    function burstLabel(kind, point) {
      const words = BURSTS[kind.id] || BURSTS.fun;
      const text = words[seq % words.length];
      const node = doc.createElement('span');
      node.className = 'vfh-link-anim-label';
      node.textContent = text;
      node.style.color = kind.color;
      node.style.left = (point.x * 100) + '%';
      node.style.top = (point.y * 100) + '%';
      labels.append(node);
      globalThis.setTimeout?.(() => node.remove(), 900);
    }

    function ensureSocialMesh() {
      const api = globalThis.VabesHomeConnections;
      if (!api?.set) return 0;
      const heroes = [...stage.querySelectorAll('.vfh-helper[data-helper-id]')]
        .map((n) => (n.dataset.helperId.startsWith('hero:') ? n.dataset.helperId : 'hero:' + n.dataset.helperId))
        .filter((id) => HERO.test(id) && !nHidden(id));
      let added = 0;
      const hub = { kind: 'sphere' };
      for (const id of heroes) {
        if (!api.get(id) && api.set(id, hub, { silent: true })?.ok) added++;
      }
      if (!api.get('architect:main') && api.set('architect:main', hub, { silent: true })?.ok) added++;
      for (const node of stage.querySelectorAll('.vfh-node[data-flow-node]')) {
        const id = node.dataset.flowNode;
        if (!id || !/^(?:project:|provider:)/.test(id)) continue;
        if (!api.get(id) && api.set(id, { kind: 'architect' }, { silent: true })?.ok) added++;
      }
      if (added) globalThis.VabesHomeConnections?.layout?.(stage);
      return added;
    }

    function nHidden(id) {
      const el = elementFor(stage, id);
      return !el || el.hidden || el.style.opacity === '0';
    }

    function send(detail = {}) {
      if (dead || !enabled || reduced || stage.dataset.linesVisible === 'false') return { ok: false, reason: 'off' };
      const kind = KINDS[String(detail.kind || '').toLowerCase()] || null;
      const fromId = typeof detail.from === 'string' && SOURCE.test(detail.from) ? detail.from : null;
      let toId = typeof detail.to === 'string' && SOURCE.test(detail.to) ? detail.to : null;
      if (!kind || !fromId) return { ok: false, reason: 'invalid' };
      if (!toId) toId = linkedTarget(fromId);
      if (!toId || toId === fromId) return { ok: false, reason: 'unlinked' };
      if (flights.length >= MAX_FLIGHT) return { ok: false, reason: 'busy' };
      const points = routePoints(fromId, toId, stage);
      if (!points) return { ok: false, reason: 'geometry' };
      const id = detail.id || `anim:${kind.id}:${fromId}:${toId}:${Date.now().toString(36)}:${(++seq).toString(36)}`;
      if (flights.some((f) => f.id === id)) return { ok: false, reason: 'dup' };

      poseActor(fromId, kind, stage);

      const trail = doc.createElementNS(layer.namespaceURI, 'circle');
      trail.setAttribute('class', 'vfh-link-anim-packet vfh-link-anim-trail');
      trail.setAttribute('r', '7');
      trail.setAttribute('opacity', '0');
      trail.setAttribute('fill', kind.color);
      layer.append(trail);

      const dot = doc.createElementNS(layer.namespaceURI, 'circle');
      dot.setAttribute('class', 'vfh-link-anim-packet');
      dot.setAttribute('r', '5.5');
      dot.setAttribute('opacity', '0');
      dot.setAttribute('fill', kind.color);
      dot.style.color = kind.color;
      dot.dataset.animKind = kind.id;
      dot.dataset.skeletonAction = kind.id;
      layer.append(dot);

      const began = Number.isFinite(detail.at) ? detail.at : lastNow;
      flights.push({
        id, kind, fromId, toId, points, began,
        duration: 1100 + kind.intensity * 200,
        dot, trail,
        reply: detail.reply !== false,
      });
      stage.dataset.linkAnimActive = String(flights.length);
      stage.dataset.linkAnimKind = kind.id;
      globalThis.document?.dispatchEvent?.(new CustomEvent('vabes-home-anim-sent', {
        detail: { id, from: fromId, to: toId, kind: kind.id, skeleton: kind.id },
      }));
      return { ok: true, id, from: fromId, to: toId, kind: kind.id };
    }

    function ambient(now) {
      if (!enabled || reduced || now < nextAmbient) return;
      nextAmbient = now + 2200 + (seq % 4) * 350;
      while (replyQueue.length) {
        const next = replyQueue.shift();
        if (send({ ...next, at: now, reply: false }).ok) return;
      }
      const snap = globalThis.VabesHomeConnections?.snapshot?.() || {};
      const social = globalThis.VabesAgentSkeleton?.socialCycle?.(seq) || KIND_IDS[seq % KIND_IDS.length];
      const pairs = [];
      for (const [fromId, record] of Object.entries(snap)) {
        if (!SOURCE.test(fromId) || !(HERO.test(fromId) || SHIP.test(fromId))) continue;
        const target = record?.target;
        const toId = target?.kind === 'agent' ? target.heroId : target?.kind === 'ship' ? target.shipId : target?.kind === 'architect' ? 'architect:main' : target?.kind === 'sphere' ? 'sphere:main' : target?.kind === 'card' ? target.cardId : null;
        if (!toId || !SOURCE.test(toId) || toId === fromId) continue;
        pairs.push([fromId, toId]);
      }
      if (!pairs.length) {
        ensureSocialMesh();
        return;
      }
      const pair = pairs[seq % pairs.length];
      send({ from: pair[0], to: pair[1], kind: social, at: now });
    }

    function tick(now) {
      if (dead) return;
      now = Number.isFinite(now) ? now : lastNow;
      lastNow = now;
      if (!enabled || reduced) {
        for (const flight of flights) {
          flight.dot.remove();
          flight.trail.remove();
        }
        flights.length = 0;
        labels.replaceChildren();
        delete stage.dataset.linkAnimActive;
        delete stage.dataset.linkAnimKind;
        return;
      }
      ambient(now);
      const view = { w: stage.clientWidth || 1, h: stage.clientHeight || 1 };
      layer.setAttribute('viewBox', `0 0 ${view.w} ${view.h}`);
      for (let i = flights.length - 1; i >= 0; i--) {
        const flight = flights[i];
        const t = clamp((now - flight.began) / flight.duration, 0, 1);
        const bounce = Math.sin(t * Math.PI);
        flight.points = routePoints(flight.fromId, flight.toId, stage) || [];
        const p = sample(flight.points, t);
        if (!p) {
          flight.dot.remove();
          flight.trail.remove();
          flights.splice(i, 1);
          continue;
        }
        const trailT = clamp(t - .08, 0, 1);
        const tp = sample(flight.points, trailT) || p;
        flight.dot.setAttribute('cx', String(p.x * view.w));
        flight.dot.setAttribute('cy', String(p.y * view.h));
        flight.dot.setAttribute('r', String(4.5 + bounce * 3));
        flight.dot.setAttribute('opacity', String(t < .06 ? t / .06 : t > .9 ? (1 - t) / .1 : 1));
        flight.trail.setAttribute('cx', String(tp.x * view.w));
        flight.trail.setAttribute('cy', String(tp.y * view.h));
        flight.trail.setAttribute('opacity', String(.2 + bounce * .25));
        if (t > .35 && t < .42 && !flight.labeled) {
          flight.labeled = true;
          burstLabel(flight.kind, p);
        }
        if (t >= 1) {
          poseActor(flight.toId, flight.kind, stage);
          burstLabel(flight.kind, p);
          globalThis.document?.dispatchEvent?.(new CustomEvent('vabes-home-anim-delivered', {
            detail: { toId: flight.toId, fromId: flight.fromId, kind: flight.kind.id, skeleton: flight.kind.id },
          }));
          if (flight.reply && HERO.test(flight.toId) && HERO.test(flight.fromId)) {
            const retort = globalThis.VabesAgentSkeleton?.socialCycle?.(seq + 1) || KIND_IDS[(seq + 1) % KIND_IDS.length];
            replyQueue.push({ from: flight.toId, to: flight.fromId, kind: retort });
          }
          flight.dot.remove();
          flight.trail.remove();
          flights.splice(i, 1);
        }
      }
      if (flights.length) stage.dataset.linkAnimActive = String(flights.length);
      else {
        delete stage.dataset.linkAnimActive;
        delete stage.dataset.linkAnimKind;
      }
    }

    function onRequest(event) {
      send(event?.detail || {});
    }

    doc.addEventListener('vabes-home-link-anim', onRequest);
    doc.addEventListener('vabes-home-connection', onConnection);
    ensureSocialMesh();
    nextAmbient = 400;

    return {
      send,
      tick,
      ensureSocialMesh,
      kinds: KINDS,
      get enabled() { return enabled; },
      setEnabled(value) {
        enabled = !!value;
        const persisted = writeEnabled(enabled);
        if (!enabled) tick(lastNow);
        return { enabled, persisted };
      },
      destroy() {
        if (dead) return;
        dead = true;
        doc.removeEventListener('vabes-home-link-anim', onRequest);
        doc.removeEventListener('vabes-home-connection', onConnection);
        for (const flight of flights) {
          flight.dot.remove();
          flight.trail.remove();
        }
        flights.length = 0;
        labels.remove();
        layer.remove();
        style.remove();
        delete stage.dataset.linkAnimActive;
        delete stage.dataset.linkAnimKind;
      },
    };
  }

  globalThis.VabesHomeLinkAnim = Object.freeze({
    mount,
    storageKey: STORAGE,
    get kinds() { return kindsFromSkeleton(); },
    get kindIds() { return Object.keys(kindsFromSkeleton()); },
    normalizeKind(value) { return kindsFromSkeleton()[String(value || '').toLowerCase()] || null; },
  });
})();
