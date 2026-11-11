(() => {
  'use strict';
  if (globalThis.VabesMapPresets) return;
  let applyCountImpl = null;
  const clamp = (n, a, b) => Math.max(a, Math.min(b, n));
  const primaryOrder = ['04-ori', '05-evi', '03-ada', '02-bid'];
  const sceneChoices = [['hierarchy', 'Иерархия'], ['tree', 'Ёлочка'], ['balanced', 'Симметрично'], ['sphere', 'Вокруг сферы'], ['compact', 'Компактно'], ['flagship', 'Один флагман'], ['wings', 'Два крыла'], ['chess', 'Шахматная']];
  function orderedMainHeroes(heroes, leadId) {
    const seen = new Set();
    const available = (heroes || []).filter((h) => h?.group === 'main' && typeof h.id === 'string' && h.id !== leadId && !seen.has(h.id) && seen.add(h.id));
    return [...primaryOrder.map((id) => available.find((h) => h.id === id)).filter(Boolean), ...available.filter((h) => !primaryOrder.includes(h.id)).sort((a, b) => (a.rank ?? 99) - (b.rank ?? 99) || a.id.localeCompare(b.id))];
  }
  function primaryHeroes(heroes, leadId) { return orderedMainHeroes(heroes, leadId).slice(0, 4); }
  function teamSelection(count, heroes, leadId) {
    const main = orderedMainHeroes(heroes, leadId);
    const reserves = (heroes || []).filter((h) => h?.group === 'reserve' && typeof h.id === 'string' && h.id !== leadId);
    if (count === 1) return { main: [], reserves: [] };
    if (count === 3) return { main: main.slice(0, 2), reserves: [] };
    if (count === 5) return { main: main.slice(0, 4), reserves: [] };
    if (count === 8) return { main, reserves };
    return null;
  }
  function prepareFlagship(fleet, heroes, leadId, shipModel, chosen = primaryHeroes(heroes, leadId)) {
    let next = { ...fleet, extras: [...(fleet.extras || [])] };
    const requested = chosen.map((h) => 'hero:' + h.id);
    for (const id of requested) next = shipModel?.clearHero ? shipModel.clearHero(next, id) : next;
    const preserved = (fleet.mainSeats || []).filter((id) => id && !requested.includes(id));
    const mainSeats = [...new Set([...requested, ...preserved])].slice(0, 4);
    next = { ...next, main: '04-honeycomb', mainSeats, extras: next.extras.filter((c) => !(c.id?.startsWith('ship:formation-') && !c.pilot && !(c.seats || []).some(Boolean))) };
    return { fleet: next, requested };
  }
  function chessFleetPoses(plan, width) {
    const mobile = width < 650;
    const places = mobile ? [[.18, .40], [.82, .40], [.18, .51], [.82, .51]] : [[.18, .32], [.82, .32], [.18, .48], [.82, .48]];
    const poses = { ...plan.poses };
    for (let i = 0; i < plan.crafts.length && i < 4; i++) {
      const c = plan.crafts[i];
      const [x, y] = places[i];
      const old = poses[c.id] || {};
      poses[c.id] = { ...old, x, y, scale: old.scale || [.66, .74, .66, .74][i] };
    }
    return poses;
  }
  function generate(name, { width = 1200, height = 760, items = [], shipPoses = {} } = {}) {
    const mobile = width < 700, out = {};
    const valid = items.filter((i) => i && typeof i.id === 'string' && i.kind !== 'main' && i.id !== 'main' && i.id !== 'lead');
    const ships = valid.filter((i) => i.kind === 'ship');
    const cards = valid.filter((i) => ['project', 'agent', 'group'].includes(i.kind));
    const helpers = valid.filter((i) => ['helper', 'reserve'].includes(i.kind));
    const left = cards.filter((i) => i.kind === 'project' || i.kind === 'group' && i.side === 'left');
    const right = cards.filter((i) => i.kind !== 'project' && !(i.kind === 'group' && i.side === 'left'));
    function put(item, x, y) {
      const scale = item.kind === 'reserve' ? .76 : item.kind === 'helper' ? .88 : item.kind === 'ship' ? (shipPoses[item.id]?.scale || 1) : 1;
      const hx = clamp((Number(item.width) || 0) * scale / 2 / width, .025, .46);
      const hy = clamp((Number(item.height) || 0) * scale / 2 / height, .02, .46);
      out[item.id] = { x: clamp(x, Math.max(hx, .07), Math.min(1 - hx, .93)), y: clamp(y, Math.max(hy, .05), Math.min(1 - hy, .95)), scale };
    }
    const podBottom = Math.max(0, ...ships.map((it) => {
      const p = shipPoses[it.id];
      return p ? (p.y + (Number(it.height) || 0) * p.scale / 2 / height) * height : height * .34;
    }));
    let cardY = Math.max(mobile ? height * .62 : 355, podBottom + 28), columnGap = 16, cardRows = 0;
    if (mobile && name !== 'compact') {
      let y = cardY;
      for (const it of [...left, ...right]) { put(it, .5, (y + (Number(it.height) || 62) / 2) / height); y += (Number(it.height) || 62) + columnGap; }
      cardRows = Math.max(0, y - cardY);
    } else if (name === 'sphere') {
      const y0 = mobile ? Math.max(height * .62, podBottom + 18) : 110;
      left.forEach((it, i) => put(it, .105, (y0 + (Number(it.height) || 62) / 2 + i * ((Number(it.height) || 62) + columnGap)) / height));
      right.forEach((it, i) => put(it, .895, (y0 + (Number(it.height) || 62) / 2 + i * ((Number(it.height) || 62) + columnGap)) / height));
      cardRows = Math.max(left.length, right.length) * 78;
    } else if (name === 'compact') {
      const ordered = [...left, ...right];
      ordered.forEach((it, i) => { const col = i % 2 === 0 ? .29 : .71, row = Math.floor(i / 2); put(it, col, (cardY + (Number(it.height) || 62) / 2 + row * ((Number(it.height) || 62) + 10)) / height); });
      cardRows = Math.ceil(ordered.length / 2) * 78;
    } else if (name === 'chess') {
      left.forEach((it, i) => put(it, .15, (cardY + (Number(it.height) || 62) / 2 + i * ((Number(it.height) || 62) + columnGap)) / height));
      right.forEach((it, i) => put(it, .85, (cardY + (Number(it.height) || 62) / 2 + 30 + i * ((Number(it.height) || 62) + columnGap)) / height));
      cardRows = Math.max(left.length, right.length) * 78 + 30;
    } else if (name === 'tree') {
      const step = (Number(cards[0]?.height) || 62) + columnGap;
      left.forEach((it, i) => put(it, .14, (cardY + step / 2 + i * step) / height));
      right.forEach((it, i) => put(it, .86, (cardY + step / 2 + i * step) / height));
      helpers.forEach((it, i) => put(it, .5 + (i - (helpers.length - 1) / 2) * .08, (podBottom + 40 + i * 42) / height));
      cardRows = Math.max(left.length, right.length) * step;
    } else if (name === 'hierarchy') {
      const step = (Number(cards[0]?.height) || 62) + columnGap;
      left.forEach((it, i) => put(it, .14, (cardY + step / 2 + i * step) / height));
      right.forEach((it, i) => put(it, .86, (cardY + step / 2 + i * step) / height));
      const rankX = (rank) => (rank === 2 ? .78 : rank === 3 ? .22 : rank === 4 ? .72 : rank === 5 ? .28 : .5);
      helpers.forEach((it) => {
        const rank = Number(it.rank) || 99;
        const y = (podBottom + (rank <= 3 ? 36 : rank <= 5 ? 88 : 130)) / height;
        put(it, rankX(rank), y);
      });
      cardRows = Math.max(left.length, right.length) * step;
    } else {
      left.forEach((it, i) => put(it, .15, (cardY + (Number(it.height) || 62) / 2 + i * ((Number(it.height) || 62) + columnGap)) / height));
      right.forEach((it, i) => put(it, .85, (cardY + (Number(it.height) || 62) / 2 + i * ((Number(it.height) || 62) + columnGap)) / height));
      cardRows = Math.max(left.length, right.length) * 78;
    }
    const fallbackShips = ships.filter((it) => !shipPoses[it.id]);
    fallbackShips.forEach((it, i) => put(it, .5 + (i - (fallbackShips.length - 1) / 2) * .12, .37));
    const helperStart = mobile ? Math.max(height * .82, cardY + cardRows + 40) : Math.max(height * .72, cardY + cardRows + 20);
    helpers.forEach((it, i) => put(it, .5, helperStart / height + i * Math.max(42, (Number(it.height) || 56) * .76 + 10) / height));
    for (const item of ships) if (shipPoses[item.id]) out[item.id] = { ...shipPoses[item.id] };
    return out;
  }

  // Arrange button removed: free drag only. apply()/vabes-home-arrange still work for templates.
  function mount(stage, { actions = stage, onApply = () => {} } = {}) {
    const doc = stage.ownerDocument;
    const teamSelector = doc.createElement('select');
    const initialMinHeight = stage.style.minHeight;
    teamSelector.setAttribute('aria-label', 'Размер команды');
    teamSelector.dataset.teamCount = '';
    teamSelector.style.cssText = 'padding:7px 10px;border:1px solid #786c4f;border-radius:8px;background:#22251f;color:#eee5d2';
    for (const count of [1, 3, 5, 8]) {
      const option = doc.createElement('option');
      option.value = String(count);
      option.textContent = 'Команда · ' + count;
      teamSelector.append(option);
    }
    teamSelector.value = '8';
    const api = globalThis.VabesHomeLayout;
    const shipModel = globalThis.VabesShipModel;
    let dead = false;
    let flagshipPreviousMain = null;

    function countRoster() {
      const characters = globalThis.VabesTeamArt?.characters || [];
      const helperIds = new Set([...stage.querySelectorAll('.vfh-helper[data-helper-id]')].map((n) => n.dataset.helperId));
      const heroes = characters.filter((h) => helperIds.has(h.id));
      const leadId = stage.querySelector('.vfh-assistants')?.dataset.mainCharacter || stage.closest('.vfh-root')?.dataset.mainCharacter || globalThis.VabesMascotPreferences?.read?.()?.profile?.heroId || characters.find((h) => h.rank === 1)?.id;
      return { characters, heroes, leadId };
    }
    function inferredTeamCount() {
      if (!api) return 8;
      const { heroes, leadId } = countRoster();
      const active = new Set((shipModel?.occupants?.(api.fleet) || []).map((s) => s.hero).filter((id) => id && id !== 'hero:' + leadId));
      for (const h of heroes) {
        const id = 'hero:' + h.id;
        const p = api.get(id);
        if (h.id !== leadId && (api.seat(id) || (p.inSphere !== true && Number.isFinite(p.x) && Number.isFinite(p.y)))) active.add(id);
      }
      const total = 1 + active.size;
      if (total <= 1) return 8;
      return [1, 3, 5, 8].reduce((best, count) => Math.abs(count - total) < Math.abs(best - total) ? count : best, 8);
    }
    function applyCount(count) {
      count = Number(count);
      const fleetApi = globalThis.VabesHomeFleet;
      const { heroes, leadId } = countRoster();
      const selection = teamSelection(count, heroes, leadId);
      if (!selection || !api?.changeFleet || !shipModel || !fleetApi) return false;
      api.beginHistoryBatch?.();
      try {
        const current = api.fleet;
        const allIds = new Set(heroes.map((h) => 'hero:' + h.id));
        if (leadId) allIds.add('hero:' + leadId);
        let base = { ...current, mainSeats: [...(current.mainSeats || [])], extras: current.extras.map((c) => ({ ...c, seats: [...(c.seats || [])] })) };
        for (const id of allIds) base = shipModel.clearHero(base, id);
        const selected = new Set([...selection.main, ...selection.reserves].map((h) => 'hero:' + h.id));
        const rect = stage.getBoundingClientRect();
        const nodes = {};
        for (const h of heroes) {
          const id = 'hero:' + h.id;
          nodes[id] = { ...api.get(id), inSphere: !selected.has(id) };
        }
        if (leadId && heroes.some((h) => h.id === leadId)) nodes['hero:' + leadId] = { ...api.get('hero:' + leadId), inSphere: true };
        api.changeFleet(base);
        const capacity = shipModel.config(base.main)?.cells?.length || 0;
        const seatMain = count === 3 && capacity >= 2;
        const mainSeats = Array.from({ length: capacity }, () => null);
        if (seatMain) selection.main.forEach((h, i) => { if (i < mainSeats.length) mainSeats[i] = 'hero:' + h.id; });
        let plan = { crafts: [], poses: {} };
        if (!seatMain && selection.main.length && count >= 5 && fleetApi.soloFormation) {
          plan = fleetApi.soloFormation(selection.main, { leadId, width: rect.width || 1200, height: rect.height || 760, existing: base.extras.filter((c) => c.id.startsWith('ship:solo-')) });
          for (const hid of plan.heroIds) {
            const id = 'hero:' + hid;
            nodes[id] = { ...nodes[id], inSphere: false, connected: true };
          }
        } else if (!seatMain && selection.main.length) {
          const reusable = base.extras.filter((c) => c.id.startsWith('ship:formation-'));
          const w = rect.width || 1200, h = rect.height || 760;
          plan = fleetApi.formation(selection.main, { leadId, width: w, height: h, existing: reusable, name: 'balanced' });
          for (let i = plan.crafts.length; i < selection.main.length; i++) {
            const hero = selection.main[i], id = 'ship:formation-' + hero.id, prior = reusable.find((c) => c.id === id);
            const position = w < 650 ? { x: .5, y: .60, scale: .56 } : { x: .5, y: .55, scale: .56 };
            plan.crafts.push({ ...prior, id, variant: prior?.variant || '03-compact', pilot: 'hero:' + hero.id, seats: [] });
            plan.poses[id] = api.get(id).x !== undefined && api.get(id).y !== undefined ? { ...position, ...api.get(id), scale: api.get(id).scale || position.scale } : position;
          }
        }
        const keep = base.extras.filter((c) => !c.id.startsWith('ship:formation-') && !c.id.startsWith('ship:reserve-') && !c.id.startsWith('ship:solo-'));
        const extras = [...keep, ...plan.crafts];
        const poses = { ...nodes, ...plan.poses };
        if (count === 8 && selection.reserves.length) {
          const BARGE = 'ship:reserve-barge';
          const ids = selection.reserves.map((h) => 'hero:' + h.id);
          const prior = base.extras.find((c) => c.id === BARGE);
          extras.push({
            ...prior,
            id: BARGE,
            variant: prior?.variant || '04-honeycomb',
            pilot: ids[0] || null,
            seats: [ids[1] || null, ids[2] || null, null, null],
          });
          const y = rect.width < 650 ? Math.max(.65, Math.min(.94, 750 / (rect.height || 900))) : .84;
          poses[BARGE] = { x: .5, y, scale: .78, connected: true };
          for (const id of ids) poses[id] = { ...poses[id], inSphere: false, connected: true };
        }
        api.changeFleet({ ...base, mainSeats: seatMain ? mainSeats : Array.from({ length: capacity }, () => null), extras }, poses);
        stage.dataset.teamCount = String(count);
        teamSelector.value = String(count);
        doc.dispatchEvent(new CustomEvent('vabes-home-fleet-ready'));
        return true;
      } finally { api.endHistoryBatch?.(); }
    }
    applyCountImpl = applyCount;
    function run(name) {
      api?.beginHistoryBatch?.();
      try { return runInternal(name); }
      finally { api?.endHistoryBatch?.(); }
    }
    function runInternal(name) {
      let rect = stage.getBoundingClientRect();
      const fleetApi = globalThis.VabesHomeFleet;
      const characters = globalThis.VabesTeamArt?.characters || [];
      const leadId = stage.querySelector('.vfh-assistants')?.dataset.mainCharacter || stage.closest('.vfh-root')?.dataset.mainCharacter || globalThis.VabesMascotPreferences?.read?.()?.profile?.heroId || characters.find((h) => h.rank === 1)?.id;
      const helperIds = new Set([...stage.querySelectorAll('.vfh-helper[data-helper-id]')].map((n) => n.dataset.helperId));
      const available = characters.filter((h) => helperIds.has(h.id));
      const count = inferredTeamCount();
      const team = teamSelection(count, available, leadId) || teamSelection(5, available, leadId);
      const requestedHeroes = team.main;
      const requested = requestedHeroes.map((h) => 'hero:' + h.id);
      if (api?.fleet && shipModel && fleetApi) {
        const current = api.fleet;
        if (name === 'flagship') {
          if (stage.dataset.arrangement !== 'flagship') flagshipPreviousMain = current.main === '04-honeycomb' ? null : current.main;
          const result = prepareFlagship(current, available, leadId, shipModel, requestedHeroes);
          api.changeFleet(result.fleet);
          doc.dispatchEvent(new CustomEvent('vabes-home-main-ship-show'));
        } else {
          let cleared = { ...current, extras: [...current.extras] };
          for (const id of requested) cleared = shipModel.clearHero(cleared, id);
          let main = cleared.main;
          if (stage.dataset.arrangement === 'flagship' && main === '04-honeycomb' && flagshipPreviousMain) {
            const capacity = shipModel.config(flagshipPreviousMain)?.cells?.length || 0;
            if (cleared.mainSeats.filter(Boolean).length <= capacity) main = flagshipPreviousMain;
          }
          cleared = { ...cleared, main };
          api.changeFleet(cleared);
          if (main !== current.main) doc.dispatchEvent(new CustomEvent('vabes-home-main-ship-show'));
          if (requestedHeroes.length) {
            const solo = name === 'hierarchy' || name === 'tree';
            const existing = cleared.extras.filter((c) => (solo ? c.id.startsWith('ship:solo-') : c.id.startsWith('ship:formation-')) && !c.pilot && !(c.seats || []).some(Boolean));
            const plan = solo && fleetApi.soloFormation
              ? fleetApi.soloFormation(requestedHeroes, { leadId, width: rect.width, height: rect.height, existing: cleared.extras.filter((c) => c.id.startsWith('ship:solo-')) })
              : fleetApi.formation(requestedHeroes, { leadId, width: rect.width, height: rect.height, existing, name: name === 'wings' ? 'compact' : name === 'chess' ? 'balanced' : name });
            const fleetPoses = name === 'chess' ? chessFleetPoses(plan, rect.width) : plan.poses;
            const dropPrefix = solo ? 'ship:formation-' : 'ship:solo-';
            const preserved = cleared.extras.filter((c) => !c.id.startsWith(dropPrefix) && !existing.some((r) => r.id === c.id));
            const extras = [...preserved];
            for (const craft of plan.crafts) {
              const index = extras.findIndex((c) => c.id === craft.id);
              if (index >= 0) extras[index] = { ...extras[index], pilot: craft.pilot };
              else extras.push(craft);
            }
            const heroPoses = {};
            for (const hid of plan.heroIds) heroPoses['hero:' + hid] = { ...api.get('hero:' + hid), inSphere: false, connected: true };
            api.changeFleet({ ...cleared, extras }, { ...fleetPoses, ...heroPoses });
          } else api.changeFleet(cleared);
        }
      }
      rect = stage.getBoundingClientRect();
      const items = [], shipItems = [];
      for (const n of stage.querySelectorAll('.vfh-node[data-flow-node],.vfh-helper[data-helper-id],.vfh-map-group[data-layout-group],.vfh-map-ship[data-ship-id]')) {
        const r = n.getBoundingClientRect();
        if (!r.width || !r.height) continue;
        let id, kind, side;
        if (n.dataset.flowNode) { id = n.dataset.flowNode; kind = n.dataset.layoutKind || 'agent'; }
        else if (n.dataset.helperId) {
          id = 'hero:' + n.dataset.helperId;
          if (api?.seat?.(id)) continue;
          kind = n.dataset.helperKind === 'reserve' || n.dataset.reserve === 'true' ? 'reserve' : 'helper';
          items.push({ id, kind, width: r.width, height: r.height, side, rank: Number(n.dataset.hierarchyRank) || 99 });
          continue;
        } else if (n.dataset.layoutGroup) {
          if (n.dataset.collapsed !== 'true') continue;
          id = n.dataset.layoutGroup; kind = 'group';
          side = r.left + r.width / 2 < rect.left + rect.width / 2 ? 'left' : 'right';
        } else {
          id = n.dataset.shipId; kind = 'ship';
          shipItems.push({ id, kind, width: r.width, height: r.height, x: (r.left + r.width / 2 - rect.left) / rect.width, y: (r.top + r.height / 2 - rect.top) / rect.height });
        }
        if (kind !== 'ship') items.push({ id, kind, width: r.width, height: r.height, side });
      }
      let shipPoses = Object.fromEntries(shipItems.map((item) => [item.id, { x: item.x, y: item.y, scale: api?.get?.(item.id)?.scale || 1 }]));
      if (name !== 'flagship' && fleetApi && requestedHeroes.length) {
        const solo = name === 'hierarchy' || name === 'tree';
        const primaryCrafts = (api?.fleet?.extras || []).filter((c) => (solo ? c.id.startsWith('ship:solo-') : c.id.startsWith('ship:formation-')) || requested.includes(c.pilot));
        const plan = solo && fleetApi.soloFormation
          ? fleetApi.soloFormation(requestedHeroes, { leadId, width: rect.width, height: rect.height, existing: primaryCrafts.filter((c) => c.id.startsWith('ship:solo-')) })
          : fleetApi.formation(requestedHeroes, { leadId, width: rect.width, height: rect.height, existing: primaryCrafts, name: name === 'wings' ? 'compact' : name === 'chess' ? 'balanced' : name });
        const fleetPoses = name === 'chess' ? chessFleetPoses(plan, rect.width) : plan.poses;
        for (const item of shipItems) if (fleetPoses[item.id]) shipPoses[item.id] = fleetPoses[item.id];
      }
      items.push(...shipItems);
      let poses = generate(name === 'wings' ? 'compact' : name, { width: rect.width, height: rect.height, items, shipPoses });
      if (rect.width < 700) {
        for (let attempt = 0; attempt < 4; attempt++) {
          const bands = { cards: [], helpers: [] };
          for (const item of items) {
            const pose = poses[item.id];
            if (!pose) continue;
            const scale = pose.scale || 1, half = (Number(item.height) || 0) * scale / 2, center = pose.y * rect.height;
            bands[item.kind === 'project' || item.kind === 'agent' || item.kind === 'group' ? 'cards' : 'helpers'].push({ top: center - half, bottom: center + half });
          }
          let next = rect.height;
          for (const points of Object.values(bands)) {
            if (!points.length) continue;
            const top = Math.min(...points.map((p) => p.top)), bottom = Math.max(...points.map((p) => p.bottom));
            const ratio = clamp(top / rect.height, 0, .94), needed = (bottom - top + 40) / Math.max(.06, 1 - ratio);
            next = Math.max(next, needed);
          }
          const prior = Number.parseFloat(doc.defaultView.getComputedStyle(stage).minHeight) || 0;
          if (next <= rect.height + 2) break;
          stage.style.minHeight = Math.max(prior, next) + 'px';
          rect = stage.getBoundingClientRect();
          if (name !== 'flagship' && fleetApi && requestedHeroes.length) {
            const solo = name === 'hierarchy' || name === 'tree';
            const primaryCrafts = (api?.fleet?.extras || []).filter((c) => (solo ? c.id.startsWith('ship:solo-') : c.id.startsWith('ship:formation-')) || requested.includes(c.pilot));
            const plan = solo && fleetApi.soloFormation
              ? fleetApi.soloFormation(requestedHeroes, { leadId, width: rect.width, height: rect.height, existing: primaryCrafts.filter((c) => c.id.startsWith('ship:solo-')) })
              : fleetApi.formation(requestedHeroes, { leadId, width: rect.width, height: rect.height, existing: primaryCrafts, name: name === 'wings' ? 'compact' : name === 'chess' ? 'balanced' : name });
            const fleetPoses = name === 'chess' ? chessFleetPoses(plan, rect.width) : plan.poses;
            for (const item of shipItems) if (fleetPoses[item.id]) shipPoses[item.id] = fleetPoses[item.id];
          }
          poses = generate(name === 'wings' ? 'compact' : name, { width: rect.width, height: rect.height, items, shipPoses });
        }
      }
      onApply(poses, name);
      globalThis.VabesHomeDefaultMesh?.apply?.(stage, { forceLayout: true });
      teamSelector.value = String(inferredTeamCount());
    }

    teamSelector.addEventListener('change', () => applyCount(teamSelector.value));
    teamSelector.value = String(inferredTeamCount());
    const rosterReady = () => { teamSelector.value = String(inferredTeamCount()); };
    for (const event of ['vabes-home-fleet-ready', 'vabes-home-fleet', 'vabes-home-layout', 'vabes-home-pool']) doc.addEventListener(event, rosterReady);
    function custom(e) { if (sceneChoices.some((c) => c[0] === e.detail?.name)) run(e.detail.name); }
    doc.addEventListener('vabes-home-arrange', custom);
    actions.append(teamSelector);
    return {
      teamSelector,
      apply: run,
      applyCount,
      refreshTeamCount() { teamSelector.value = String(inferredTeamCount()); },
      destroy() {
        if (dead) return;
        dead = true;
        doc.removeEventListener('vabes-home-arrange', custom);
        for (const event of ['vabes-home-fleet-ready', 'vabes-home-fleet', 'vabes-home-layout', 'vabes-home-pool']) doc.removeEventListener(event, rosterReady);
        stage.style.minHeight = initialMinHeight;
        teamSelector.remove();
      },
    };
  }
  globalThis.VabesMapPresets = Object.freeze({
    generate, mount, sceneChoices, prepareFlagship, chessFleetPoses, teamSelection,
    applyCount(count) { return applyCountImpl?.(count); },
  });
})();
