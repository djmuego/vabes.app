/* Default home map wiring: architect hub, planner chain, sphere, projects, reserve barge. */
(function (root) {
  'use strict';
  if (root.VabesHomeDefaultMesh) return;

  const BOOT_KEY = 'vabes.home.default-mesh.v2';
  const CHAIN = Object.freeze(['hero:04-ori', 'hero:03-ada', 'hero:05-evi', 'hero:02-bid']);

  function apply(stage, options = {}) {
    const api = root.VabesHomeConnections;
    if (!api?.set || !stage?.isConnected) return { ok: false, added: 0 };

    let added = 0;
    const silent = { silent: true };
    const ensure = (sourceId, target) => {
      if (api.get(sourceId) || api.isDisconnected?.(sourceId)) return;
      if (/^(project|provider|lane):/.test(sourceId) && root.VabesHomeLayout?.connected?.(sourceId) === false) return;
      if (api.set(sourceId, target, silent)?.ok) added++;
    };

    ensure('architect:main', { kind: 'architect' });
    ensure('hero:04-ori', { kind: 'architect' });
    for (let i = 1; i < CHAIN.length; i++) {
      ensure(CHAIN[i], { kind: 'agent', heroId: CHAIN[i - 1] });
    }
    ensure('ship:reserve-barge', { kind: 'architect' });

    for (const node of stage.querySelectorAll('.vfh-node[data-flow-node]')) {
      const id = node.dataset.flowNode;
      if (!id) continue;
      if (/^project:/.test(id) || /^provider:/.test(id)) ensure(id, { kind: 'architect' });
    }

    // Existing waypoints are user-owned; fresh connections are already straight.
    if (added || options.forceLayout) api.layout?.(stage);
    if (added && !options.skipMark) {
      try { root.localStorage?.setItem(BOOT_KEY, String(Date.now())); } catch { /* session-only ok */ }
    }
    return { ok: true, added };
  }

  function applySimple(stage,data={}) {
    const api=root.VabesHomeConnections;if(!api?.restore||!stage?.isConnected)return {ok:false};
    const snapshot=api.snapshot(),cards=[...stage.querySelectorAll('.vfh-node[data-flow-node]')].filter(n=>n.getBoundingClientRect().width>0),view=root.VabesFlowHome?.derive?.(data),nodes=view?.nodes||[];
    const ids=new Set([...Object.keys(snapshot),...cards.map(n=>n.dataset.flowNode),...stage.querySelectorAll('.vfh-map-ship[data-ship-id]')].map(n=>typeof n==='string'?n:n.dataset.shipId));
    for(const n of stage.querySelectorAll('.vfh-helper[data-helper-id]'))ids.add('hero:'+n.dataset.helperId);
    const next=Object.create(null);for(const id of ids)next[id]={disconnected:true};
    next['architect:main']={target:{kind:'architect'},waypoints:[]};
    const projects=new Set(cards.map(n=>n.dataset.flowNode).filter(id=>id.startsWith('project:')));
    for(const card of cards){const id=card.dataset.flowNode;if(!/^(project|provider|lane):/.test(id))continue;
      let target={kind:'architect'};
      if(!id.startsWith('project:')){const model=nodes.find(n=>n.id===id),lanes=(data.lanes||[]).filter(l=>model?.laneNumbers?.includes(l.n)||id==='lane:'+l.n),keys=[...new Set(lanes.map(l=>'project:'+l.key))];if(keys.length===1&&projects.has(keys[0]))target={kind:'card',cardId:keys[0]};}
      next[id]={target,waypoints:[]};
    }
    return api.restore(next);
  }
  root.VabesHomeDefaultMesh = Object.freeze({ apply, applySimple, chain: CHAIN });
})(globalThis);
