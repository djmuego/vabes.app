/* Bounded visual visit motion for crew already seated in map ships. */
(function (root) {
  'use strict';
  if (root.VabesBoatVisits) return;

  const PHASE_MS = { outbound: 900, dock: 800, returning: 900 };
  const MAX_ACTIVE = 2;
  const COOLDOWN_MS = 12000;
  const clamp = (value, min, max) => Math.max(min, Math.min(max, Number(value) || 0));

  function mount(stage) {
    const doc = stage?.ownerDocument || root.document;
    if (!stage || !doc) return { visit: () => false, tick() {}, reset() {}, destroy() {} };

    const visits = new Map();
    const cooldowns = new Map();
    let lastNow = null;
    let destroyed = false;
    const style = doc.createElement('style');
    style.textContent = '.vfh-visit-prop{position:absolute;z-index:999;right:-2px;top:4px;display:block;font:22px/1 system-ui,sans-serif;pointer-events:none;filter:drop-shadow(0 0 5px #f3ce7b);animation:vfh-visit-pop .55s ease-out both}.vfh-visit-prop svg{width:34px;height:34px;overflow:visible}.vfh-visit-prop path{fill:none;stroke:#f4d0a0;stroke-width:3;stroke-linecap:round;filter:drop-shadow(0 0 3px #f37a54)}@keyframes vfh-visit-pop{from{opacity:0;transform:scale(.35) rotate(-16deg)}to{opacity:1;transform:scale(1) rotate(0)}}@media(prefers-reduced-motion:reduce){.vfh-visit-prop{animation:none}}';
    doc.head?.append(style);

    function heroKey(value) {
      const id = typeof value === 'string' ? value.replace(/^hero:/, '') : '';
      return /^[A-Za-z0-9-]{1,64}$/.test(id) ? id : null;
    }

    function currentNodes(heroId) {
      const ship = stage.querySelector('.vfh-map-ship[data-pilot-id="' + heroId + '"]');
      const helper = stage.querySelector('.vfh-helper[data-helper-id="' + heroId + '"]');
      const hero = 'hero:' + heroId;
      const seatedOn = root.VabesHomeLayout?.seat?.(hero);
      if (!ship || !helper || !seatedOn || seatedOn !== ship.dataset.shipId || ship.dataset.pilotId !== heroId) return null;
      if (ship.hidden || helper.hidden || !stage.contains(ship) || !stage.contains(helper)) return null;
      return { ship, helper };
    }

    function removeProp(visit) {
      visit.prop?.remove();
      visit.prop = null;
      for (const node of [visit.nodes?.ship, visit.nodes?.helper]) {
        if (!node) continue;
        delete node.dataset.visitAction;
        delete node.dataset.visitGesture;
      }
    }

    function clearOffset(node) {
      if (!node?.style) return;
      node.style.setProperty('--vfh-ride-x', '0px');
      node.style.setProperty('--vfh-ride-y', '0px');
      node.style.setProperty('--vfh-ride-bank', '0deg');
    }

    function applyOffset(visit, t) {
      let start;
      let point;
      try {
        start = visit.sample(0);
        point = visit.sample(clamp(t, 0, .75));
      } catch {
        return false;
      }
      if (!start || !point || ![start.x, start.y, point.x, point.y].every(Number.isFinite)) return false;
      const dx = point.x - start.x;
      const dy = point.y - start.y;
      const bank = clamp(dx / 24, -8, 8);
      for (const node of [visit.nodes.ship, visit.nodes.helper]) {
        node.style.setProperty('--vfh-ride-x', dx + 'px');
        node.style.setProperty('--vfh-ride-y', dy + 'px');
        node.style.setProperty('--vfh-ride-bank', bank + 'deg');
      }
      return true;
    }

    function showDock(visit) {
      for (const node of [visit.nodes.ship, visit.nodes.helper]) {
        node.dataset.visitAction = visit.action;
        node.dataset.visitGesture = visit.action;
      }
      if (visit.action === 'inspect') return;
      const prop = doc.createElement('span');
      prop.className = 'vfh-visit-prop';
      prop.setAttribute('aria-hidden', 'true');
      if (visit.action === 'whip') {
        const svg = doc.createElementNS('http://www.w3.org/2000/svg', 'svg');
        svg.setAttribute('viewBox', '0 0 36 36');
        const path = doc.createElementNS('http://www.w3.org/2000/svg', 'path');
        path.setAttribute('d', 'M5 29 C12 28 10 18 18 17 S25 11 23 5 M18 17 Q27 23 32 14');
        svg.append(path);
        prop.append(svg);
      } else {
        prop.textContent = visit.action === 'candy' ? '🍬' : '✦';
      }
      visit.nodes.helper.append(prop);
      visit.prop = prop;
    }

    function clearVisit(heroId, visit, cooldown = true) {
      clearOffset(visit.nodes?.ship);
      clearOffset(visit.nodes?.helper);
      removeProp(visit);
      visits.delete(heroId);
      if (cooldown && lastNow !== null) cooldowns.set(heroId, lastNow + COOLDOWN_MS);
    }

    function cancelAll() {
      for (const [heroId, visit] of [...visits]) clearVisit(heroId, visit, false);
    }

    function reducedMotion() {
      try { return !!root.matchMedia?.('(prefers-reduced-motion: reduce)').matches; }
      catch { return false; }
    }

    function visit(options = {}) {
      if (destroyed || visits.size >= MAX_ACTIVE) return false;
      const heroId = heroKey(options.heroId);
      if (!heroId || typeof options.sample !== 'function') return false;
      if (visits.has(heroId)) return false;
      const now = lastNow ?? 0;
      if (!options.force && (cooldowns.get(heroId) || 0) > now) return false;
      const nodes = currentNodes(heroId);
      if (!nodes) return false;
      const action = ['inspect', 'touch', 'candy', 'whip'].includes(options.action) ? options.action : 'inspect';
      visits.set(heroId, {
        heroId,
        sourceId: typeof options.sourceId === 'string' ? options.sourceId : '',
        action,
        sample: options.sample,
        nodes,
        phase: 'outbound',
        phaseStartedAt: null,
        prop: null,
        force: options.force === true,
      });
      return true;
    }

    function tick(now, options = {}) {
      if (destroyed) return 0;
      const time = Number.isFinite(now) ? Math.max(lastNow ?? now, now) : (lastNow ?? 0);
      lastNow = time;
      if (options.active === false || doc.hidden || reducedMotion()) {
        cancelAll();
        return 0;
      }
      for (const [heroId, visit] of [...visits]) {
        const nodes = currentNodes(heroId);
        if (!nodes) {
          clearVisit(heroId, visit, false);
          continue;
        }
        visit.nodes = nodes;
        if (visit.phaseStartedAt === null) {
          visit.phaseStartedAt = time;
          cooldowns.set(heroId, time + COOLDOWN_MS);
          if (!applyOffset(visit, 0)) clearVisit(heroId, visit, false);
          continue;
        }
        const elapsed = Math.max(0, time - visit.phaseStartedAt);
        const duration = PHASE_MS[visit.phase];
        if (elapsed >= duration) {
          if (visit.phase === 'outbound') {
            visit.phase = 'dock';
            visit.phaseStartedAt = time;
            if (!applyOffset(visit, .75)) { clearVisit(heroId, visit, false); continue; }
            showDock(visit);
          } else if (visit.phase === 'dock') {
            removeProp(visit);
            visit.phase = 'returning';
            visit.phaseStartedAt = time;
            if (!applyOffset(visit, .75)) clearVisit(heroId, visit, false);
          } else {
            clearVisit(heroId, visit, true);
          }
        } else if (visit.phase === 'outbound') {
          if (!applyOffset(visit, .75 * elapsed / duration)) clearVisit(heroId, visit, false);
        } else if (visit.phase === 'returning') {
          if (!applyOffset(visit, .75 * (1 - elapsed / duration))) clearVisit(heroId, visit, false);
        }
      }
      return visits.size;
    }

    function reset() {
      cancelAll();
      cooldowns.clear();
      lastNow = null;
      return 0;
    }

    function visibility() {
      if (doc.hidden) cancelAll();
    }
    doc.addEventListener('visibilitychange', visibility);

    return {
      visit,
      tick,
      reset,
      destroy() {
        if (destroyed) return;
        reset();
        destroyed = true;
        doc.removeEventListener('visibilitychange', visibility);
        style.remove();
      },
    };
  }

  root.VabesBoatVisits = Object.freeze({ mount });
})(globalThis);
