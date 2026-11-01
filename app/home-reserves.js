/* Home-only reserved crew ships and their decorative sphere link. */
(function (root) {
  'use strict';
  if (root.VabesHomeReserves) return;

  const RESERVES = ['06-sofa', '07-pip', '08-patch'];
  const RESERVE_HOME = Object.freeze({ '06-sofa': { x: .34, y: .92 }, '07-pip': { x: .14, y: .875 }, '08-patch': { x: .86, y: .875 } });
  const BARGE_HOME = Object.freeze({ x: .5, y: .79, scale: .74 });
  const BARGE_ID = 'ship:reserve-barge';
  const MIGRATION_KEY = 'vabes.home.reserve.home.v1';
  const clamp = (value, min, max) => Math.max(min, Math.min(max, Number(value) || 0));

  function mount(stage) {
    const doc = stage?.ownerDocument || root.document;
    const layout = root.VabesHomeLayout;
    const ships = root.VabesShipModel;
    if (!stage || !doc || !layout?.changeFleet || !ships?.clearHero) return { tick() {}, destroy() {} };

    let destroyed = false;
    let migrated = false;
    let style = null;
    const wires = new Map();const gradients=new Map();
    const wireSvg = doc.createElementNS('http://www.w3.org/2000/svg', 'svg');
    wireSvg.setAttribute('aria-hidden', 'true');
    wireSvg.classList.add('vfh-reserve-wires');
    wireSvg.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:1;overflow:visible';
    stage.append(wireSvg);const defs=doc.createElementNS(wireSvg.namespaceURI,'defs');wireSvg.append(defs);const gradientPrefix='vfh-red-'+Math.random().toString(36).slice(2,8);
    style = doc.createElement('style');
    style.textContent = '.vfh-map-ship[data-reserve=true]>img{filter:sepia(.5) saturate(2) hue-rotate(320deg)}.vfh-map-ship[data-reserve=true] .vfh-map-ship-name{color:#f06b6b!important;text-shadow:0 0 6px #e34b4b88}.vfh-reserve-wire{fill:none;stroke:#f0444b;stroke-width:1.35;opacity:.88;filter:drop-shadow(0 0 3px #ff333388);vector-effect:non-scaling-stroke;stroke-dasharray:4 7;animation:vfh-reserve-flow 1.8s linear infinite}@keyframes vfh-reserve-flow{to{stroke-dashoffset:-22}}.vfh-root[data-animating=false] .vfh-reserve-wire,body:not(.home-view) .vfh-reserve-wire{animation-play-state:paused}.vfh-reserve-wires[data-hidden=true]{display:none}@media(prefers-reduced-motion:reduce){.vfh-reserve-wire{animation:none!important}}';
    doc.head?.append(style);

    function reserveShipId(heroId) {
      return BARGE_ID;
    }

    function bargeCraft(fleet) {
      let craft = fleet.extras.find((c) => c.id === BARGE_ID);
      if (craft) return craft;
      craft = { id: BARGE_ID, variant: '04-honeycomb', pilot: null, seats: [null, null, null, null] };
      return craft;
    }

    function placeOnBarge(craft, hero) {
      if (craft.pilot === hero) return craft;
      if ((craft.seats || []).includes(hero)) return craft;
      if (!craft.pilot) return { ...craft, pilot: hero };
      const seats = [...(craft.seats || [])];
      const slot = seats.findIndex((s) => !s);
      if (slot >= 0) seats[slot] = hero;
      else seats[0] = hero;
      return { ...craft, seats };
    }

    function removeFromBarge(craft, hero) {
      if (craft.pilot === hero) return { ...craft, pilot: null };
      return { ...craft, seats: (craft.seats || []).map((h) => (h === hero ? null : h)) };
    }

    function commit(fleet, poses) {
      layout.changeFleet(fleet, poses);
    }

    function homePosition(heroId, event) {
      const rect = stage.getBoundingClientRect();
      const bare = heroId.replace(/^hero:/, '');
      const anchor = RESERVE_HOME[bare];
      const defaultRelease = Math.abs((event?.x ?? .5) - .5) < .02 && Math.abs((event?.y ?? .73) - .73) < .03;
      let x = Number.isFinite(event?.x) ? event.x : anchor?.x ?? .5;
      let y = Number.isFinite(event?.y) ? event.y : anchor?.y ?? .88;
      if ((defaultRelease || !Number.isFinite(event?.x)) && anchor) x = anchor.x;
      const mobile = rect.width > 0 && rect.width < 650;
      if ((defaultRelease || !Number.isFinite(event?.y)) && anchor) y = mobile ? (bare === '06-sofa' ? .93 : .86) : anchor.y;
      return { x: clamp(x, .08, .92), y: clamp(y, .65, .94) };
    }

    function callToShip(heroId, event) {
      const hero = heroId.startsWith('hero:') ? heroId : 'hero:' + heroId;
      if (!RESERVES.includes(hero.slice(5))) return;
      const fleet = layout.fleet;
      const cleared = ships.clearHero(fleet, hero);
      const position = homePosition(hero, event);
      position.x = .5;
      position.y = Math.min(position.y, cleared.extras.some((c) => c.id === BARGE_ID) ? position.y : (stage.getBoundingClientRect().width < 650 ? .78 : .84));
      let craft = bargeCraft(cleared);
      craft = placeOnBarge(craft, hero);
      const extras = cleared.extras.filter((c) => !c.id.startsWith('ship:reserve-') || c.id === BARGE_ID);
      const idx = extras.findIndex((c) => c.id === BARGE_ID);
      if (idx >= 0) extras[idx] = craft;
      else extras.push(craft);
      const actorPose = { ...layout.get(hero), inSphere: false, connected: true };
      const shipPose = { ...(layout.get(BARGE_ID) || {}), ...BARGE_HOME, connected: true };
      commit({ ...cleared, extras }, { [hero]: actorPose, [BARGE_ID]: shipPose });
      markCrafts();
    }

    function returnHome(heroId) {
      const hero = heroId.startsWith('hero:') ? heroId : 'hero:' + heroId;
      if (!RESERVES.includes(hero.slice(5))) return;
      const fleet = layout.fleet;
      const craft = fleet.extras.find((c) => c.id === BARGE_ID);
      if (!craft) {
        commit(fleet, { [hero]: { ...layout.get(hero), inSphere: true, connected: false } });
        return;
      }
      const nextCraft = removeFromBarge(craft, hero);
      const cleared = ships.clearHero(fleet, hero);
      const extras = cleared.extras.filter((c) => c.id !== BARGE_ID);
      const seated = [nextCraft.pilot, ...(nextCraft.seats || [])].filter(Boolean);
      if (seated.length) extras.push(nextCraft);
      commit({ ...cleared, extras }, {
        [hero]: { ...layout.get(hero), inSphere: true, connected: false },
      });
    }

    function markCrafts() {
      for (const node of stage.querySelectorAll('.vfh-map-ship[data-ship-id]')) {
        const craftId = node.dataset.shipId;
        if (craftId !== BARGE_ID && !craftId.startsWith('ship:reserve-')) continue;
        node.dataset.reserve = 'true';
        node.dataset.reserveCraft = craftId === BARGE_ID ? 'barge' : 'true';
      }
    }

    function removeStaleWires(activeIds) {
      for (const [id, path] of wires) if (!activeIds.has(id)) {
        path.remove();
        wires.delete(id);gradients.get(id)?.remove();gradients.delete(id);
      }
    }

    function updateWires() {
      if (destroyed) return;
      const sphere = stage.querySelector('[data-owl-sphere]');
      const sphereRect = sphere?.getBoundingClientRect();
      const stageRect = stage.getBoundingClientRect();
      const active = new Set();
      const called = layout.fleet.extras.filter((craft) => craft.id === BARGE_ID && (craft.pilot || (craft.seats || []).some(Boolean)));
      for (const craft of called) {
        const node = stage.querySelector('.vfh-map-ship[data-ship-id="' + craft.id + '"]');
        if (!node || !sphereRect?.width || !sphereRect?.height || !stageRect.width || !stageRect.height) continue;
        active.add(craft.id);
        let path = wires.get(craft.id);
        if (!path) {
          path = doc.createElementNS('http://www.w3.org/2000/svg', 'path');
          path.setAttribute('class', 'vfh-reserve-wire');
          path.dataset.reserveWire = craft.id;
          wireSvg.append(path);
          wires.set(craft.id, path);const gradient=doc.createElementNS(wireSvg.namespaceURI,'linearGradient');gradient.id=gradientPrefix+'-'+craft.id.replace(/[^a-z0-9-]/gi,'');gradient.setAttribute('gradientUnits','userSpaceOnUse');for(const[offset,color]of [[0,'#f0444b'],[.6,'#ebd8cf'],[1,'#f3ca79']]){const stop=doc.createElementNS(wireSvg.namespaceURI,'stop');stop.setAttribute('offset',String(offset));stop.setAttribute('stop-color',color);gradient.append(stop);}defs.append(gradient);gradients.set(craft.id,gradient);path.style.stroke='url(#'+gradient.id+')';
        }
        const craftRect = node.getBoundingClientRect();
        const sphereX = sphereRect.left + sphereRect.width / 2;
        const sphereY = sphereRect.top + sphereRect.height / 2;
        const side = craftRect.left + craftRect.width / 2 < sphereX ? 1 : -1;
        const startX = (side > 0 ? craftRect.right : craftRect.left) - stageRect.left;
        const startY = craftRect.top + craftRect.height / 2 - stageRect.top;
        const dx = startX + stageRect.left - sphereX;
        const dy = startY + stageRect.top - sphereY;
        const rx = sphereRect.width * .32;
        const ry = sphereRect.height * .32;
        const factor = 1 / Math.sqrt((dx * dx) / (rx * rx) + (dy * dy) / (ry * ry) || 1);
        const endX = sphereX + dx * factor - stageRect.left;
        const endY = sphereY + dy * factor - stageRect.top;
        const d = `M ${startX} ${startY} C ${startX + (endX - startX) / 3} ${startY + (endY - startY) / 3}, ${startX + (endX - startX) * 2 / 3} ${startY + (endY - startY) * 2 / 3}, ${endX} ${endY}`;
        path.setAttribute('d', d);const gradient=gradients.get(craft.id);if(gradient){gradient.setAttribute('x1',startX);gradient.setAttribute('y1',startY);gradient.setAttribute('x2',endX);gradient.setAttribute('y2',endY);}
      }
      removeStaleWires(active);
      wireSvg.dataset.hidden = String(!!doc.hidden);
    }

    function onPool(event) {
      const detail = event.detail || {};
      if (typeof detail.id !== 'string' || !detail.id.startsWith('hero:') || !RESERVES.includes(detail.id.slice(5))) return;
      if (detail.inSphere === false) callToShip(detail.id, detail);
      else if (detail.inSphere === true) returnHome(detail.id);
    }

    function migrate() {
      if (migrated) return;
      try {
        if (localStorage.getItem(MIGRATION_KEY) === '2') { migrated = true; return; }
      } catch { /* Keep the migration session-local when storage is unavailable. */ }
      const fleet = layout.fleet;
      let craft = bargeCraft(fleet);
      for (const old of fleet.extras) {
        if (!old.id.startsWith('ship:reserve-') || old.id === BARGE_ID) continue;
        if (old.pilot) craft = placeOnBarge(craft, old.pilot);
        for (const seat of old.seats || []) if (seat) craft = placeOnBarge(craft, seat);
      }
      // Migrate only real legacy reserve hulls; never steal existing user assignments.
      const seated = [craft.pilot, ...(craft.seats || [])].filter(Boolean);
      const hadLegacy = fleet.extras.some((c) => c.id.startsWith('ship:reserve-') && c.id !== BARGE_ID);
      if (!hadLegacy) { migrated=true;return; }
      migrated = true;
      try { localStorage.setItem(MIGRATION_KEY, '2'); } catch { /* The in-memory flag still prevents re-entry. */ }
      const extras = fleet.extras.filter((c) => !c.id.startsWith('ship:reserve-') || c.id === BARGE_ID);
      if (seated.length) {
        const idx = extras.findIndex((c) => c.id === BARGE_ID);
        if (idx >= 0) extras[idx] = craft;
        else extras.push(craft);
      }
      const poses = { [BARGE_ID]: { ...BARGE_HOME, connected: true } };
      for (const id of seated) poses[id] = { ...layout.get(id), inSphere: false, connected: true };
      commit({ ...fleet, extras }, poses);
    }

    function visibility() {
      wireSvg.dataset.hidden = String(!!doc.hidden);
    }

    function tick() {
      if (destroyed) return;
      migrate();
      markCrafts();
      updateWires();
    }

    doc.addEventListener('vabes-home-pool', onPool);
    doc.addEventListener('visibilitychange', visibility);
    markCrafts();
    tick();

    return {
      tick,
      destroy() {
        if (destroyed) return;
        destroyed = true;
        doc.removeEventListener('vabes-home-pool', onPool);
        doc.removeEventListener('visibilitychange', visibility);
        wireSvg.remove();
        style.remove();
        wires.clear();gradients.clear();
      },
    };
  }

  root.VabesHomeReserves = Object.freeze({ mount, reserveHeroes: RESERVES.slice() });
})(globalThis);
