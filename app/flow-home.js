/* Read-only home flow. The host owns navigation; no network or process actions. */
(() => {
  'use strict';
  const NS='http://www.w3.org/2000/svg',STYLE_ID='vabes-flow-home-style';
  const text=(value,fallback='')=>typeof value==='string'&&value.trim()?value.trim().slice(0,160):fallback;
  const yes=value=>Boolean(value);
  const list=value=>Array.isArray(value)?value:[];
  const providerNames={claude:'Claude Code',codex:'Codex',cursor:'Cursor',gemini:'Gemini CLI',opencode:'OpenCode'};
  const tr=(lang,ru,en)=>lang==='en'?en:ru;
  const providerId=(vendor,model)=>'provider:'+text(vendor,'unknown')+'|'+text(model);
  const decisionId=d=>[text(d.key||d.project,'unassigned'),text(d.id,'question'),text(d.since)].join('|');
  function derive(data={},options={}){
    data=data&&typeof data==='object'?data:{};const language=options.language==='en'?'en':'ru',lanes=list(data.lanes),projects=new Map(),groups=new Map(),laneGroups=new Map(),modelGroups=new Map(),laneModels=new Map();
    for(const p of list(data.projects))if(p?.key)projects.set(String(p.key),{id:'project:'+p.key,key:String(p.key),kind:'project',name:text(p.name,String(p.key)),icon:typeof p.icon==='string'?p.icon:null,working:0,total:0,pending:0,queued:0,completed:0});
    for(const lane of lanes){
      const key=text(lane.key,'unassigned');if(!projects.has(key))projects.set(key,{id:'project:'+key,key,kind:'project',name:text(lane.project,key==='unassigned'?tr(language,'Проект не указан','Project not specified'):key),working:0,total:0,pending:0,queued:0,completed:0});
      const vendor=text(lane.vendor,'unknown'),model=text(lane.model),id=providerId(vendor,model);
      if(!groups.has(id)){groups.set(id,{id,kind:'provider',provider:vendor,model:'',models:[],name:providerNames[vendor]||vendor,working:0,total:0,pending:0,queued:0,completed:0,laneNumbers:[]});modelGroups.set(id,new Map());}
      const node=groups.get(id),project=projects.get(key),models=modelGroups.get(id);
      if(!models.has(model))models.set(model,{model,working:0,total:0,pending:0,queued:0,completed:0,laneNumbers:[]});
      const modelGroup=models.get(model);node.total++;modelGroup.total++;project.total++;
      if(lane.state==='working'){node.working++;modelGroup.working++;project.working++;}
      node.laneNumbers.push(lane.n);modelGroup.laneNumbers.push(lane.n);
      if(lane.n!==undefined){laneGroups.set(String(lane.n),id);laneModels.set(String(lane.n),modelGroup);}
    }
    for(const node of groups.values()){
      node.models=[...modelGroups.get(node.id).values()].sort((a,b)=>a.model.localeCompare(b.model));
      node.model=node.models.length===1?node.models[0].model:'';
    }
    const decisions=[],seen=new Set();
    for(const d of list(data.decisions)){
      if(!d||typeof d!=='object')continue;const id=decisionId(d);if(seen.has(id))continue;seen.add(id);
      let key=text(d.key);if(!key&&d.project)key=[...projects.values()].find(p=>p.name===d.project)?.key||'';key||='unassigned';
      if(!projects.has(key))projects.set(key,{id:'project:'+key,key,kind:'project',name:text(d.project,key==='unassigned'?tr(language,'Проект не указан','Project not specified'):key),working:0,total:0,pending:0,queued:0,completed:0});
      const explicitLane=d.n??d.laneNumber??(typeof d.lane==='number'?d.lane:undefined),sourceId=explicitLane!==undefined?laneGroups.get(String(explicitLane)):null;
      const answered=yes(d.answered),queued=!answered&&yes(d.escalated),project=projects.get(key),source=sourceId?groups.get(sourceId):project;
      if(answered){project.completed++;if(source!==project)source.completed++;}else{project.pending++;if(source!==project)source.pending++;if(queued){project.queued++;if(source!==project)source.queued++;}}
      const sourceModel=explicitLane!==undefined?laneModels.get(String(explicitLane)):null;
      if(sourceModel){if(answered)sourceModel.completed++;else{sourceModel.pending++;if(queued)sourceModel.queued++;}}
      decisions.push({id,project:key,sourceId:source.id,sourceKnown:!!sourceId,answered,queued,answerKey:answered?id+'|'+String(d.answered?.at??d.answered?.text??'answered'):null,what:text(d.what)});
    }
    const limit=Math.max(8,Math.min(12,Number(options.maxNodes)||10)),sideLimit=Math.floor(limit/2),sourceMap=new Map();
    function bound(nodes,kind){
      const sorted=nodes.sort((a,b)=>b.pending-a.pending||b.working-a.working||a.name.localeCompare(b.name));if(sorted.length<=sideLimit){for(const n of sorted)sourceMap.set(n.id,n.id);return sorted;}
      const keep=sorted.slice(0,sideLimit-1),rest=sorted.slice(sideLimit-1),id='more:'+kind,summary={id,kind,aggregate:true,name:tr(language,'Ещё '+rest.length+(kind==='project'?' проектов':' групп'),'Another '+rest.length+(kind==='project'?' projects':' groups')),members:rest.map(n=>n.name),working:0,total:0,pending:0,queued:0,completed:0};
      if(kind==='provider'){summary.laneNumbers=[];summary.providers=[];summary.models=[];}
      for(const n of rest){for(const field of ['working','total','pending','queued','completed'])summary[field]+=n[field];if(kind==='provider'){summary.laneNumbers.push(...n.laneNumbers);summary.providers.push(n.provider);summary.models.push(...n.models.map(model=>({...model,provider:n.provider})));}sourceMap.set(n.id,id);}for(const n of keep)sourceMap.set(n.id,n.id);return keep.concat(summary);
    }
    const left=bound([...projects.values()],'project'),right=bound([...groups.values()],'provider');
    for(const d of decisions)d.displaySourceId=sourceMap.get(d.sourceId)||d.sourceId;
    const pending=decisions.filter(d=>!d.answered),queued=pending.filter(d=>d.queued),completed=decisions.filter(d=>d.answered),working=lanes.filter(l=>l.state==='working').length;
    const rawMode=data.attentionPolicy?.mode,mode=['manual','after-delay','architect'].includes(rawMode)?rawMode:data.attentionPolicy?.enabled?'after-delay':'manual';
    const workingArchitects=lanes.filter(l=>l.state==='working'&&(/architect|архитектор/i.test(String(l.role))||l.letter==='O'));
    const activeArchitect=queued.some(d=>workingArchitects.some(l=>l.key===d.project));
    let centerLabel=tr(language,'Решаете вы','You decide'),detail=tr(language,'Важные вопросы остаются перед вами.','Important questions stay in your view.'),emotion=pending.length?'attention':working?'working':'calm';
    if(mode==='after-delay'){centerLabel=queued.length?tr(language,'Передано на разбор','Queued for review'):tr(language,'Сначала ваше решение','Your decision first');const minutes=Number(data.attentionPolicy?.afterMinutes);detail=Number.isFinite(minutes)&&minutes>0?tr(language,'Ожидание: '+minutes+' мин. Передача отображается по факту.','Wait: '+minutes+' min. Handoffs appear when recorded.'):tr(language,'Время ожидания — в настройках. Передача отображается по факту.','Waiting time is in settings. Handoffs appear when recorded.');}
    if(mode==='architect'){centerLabel=queued.length?tr(language,'Передано архитектору','Sent to the architect'):tr(language,'Режим архитектора','Architect mode');detail=queued.length?tr(language,'В очереди '+queued.length+'. Ответ появится после решения.','Queued: '+queued.length+'. Answers appear after a decision.'):tr(language,'Подтверждённых передач пока нет.','No recorded handoffs yet.');}
    if(mode!=='manual'&&activeArchitect){centerLabel=tr(language,'Архитектор активен','Architect is active');detail=tr(language,'Вопросы переданы. Цикл архитектора работает.','Questions are queued. An architect cycle is working.');emotion='thinking';}
    const empty=projects.size===0&&lanes.length===0&&decisions.length===0;
    if(empty)detail=tr(language,'Добавьте свой проект, чтобы увидеть его рабочий поток.','Add your project to see its workflow.');
    return {language,mode,empty,left,right,nodes:left.concat(right),decisions,counts:{working,pending:pending.length,queued:queued.length,completed:completed.length,agents:lanes.length,projects:projects.size},center:{label:centerLabel,detail,emotion},answerKeys:completed.map(d=>d.answerKey)};
  }
  function installStyle(doc) {
    if (doc.getElementById(STYLE_ID)) return;
    const style = doc.createElement('style');
    style.id = STYLE_ID;
    style.textContent = `
      .vfh-root{--vfh-gold:#d6c4a5;--vfh-ink:#f1eee8;--vfh-dim:#a19e96;--vfh-green:#9bc7b0;--vfh-amber:#e6bc7c;--vfh-blue:#91b7bf;--vfh-atom-gray:#3a3d42;--vfh-atom-gray-soft:#3a3d4247;--vfh-atom-red:#c4615f;--vfh-atom-red-soft:#c4615f66;--vfh-atom-gold-soft:#d6c4a524;color:var(--vfh-ink);font-family:Inter,'Segoe UI',sans-serif;isolation:isolate;display:grid;grid-template-rows:auto minmax(600px,1fr) auto auto;gap:14px}
      .vfh-root *{box-sizing:border-box}.vfh-head{display:flex;align-items:center;justify-content:space-between;gap:20px;padding:0 2px 2px}.vfh-kicker{font:500 9px/1.5 'JetBrains Mono',monospace;letter-spacing:.16em;color:var(--vfh-gold)}.vfh-heading{font-size:clamp(23px,2.2vw,34px);font-weight:500;letter-spacing:-.045em;line-height:1.2;margin:7px 0}.vfh-sub{font-size:12px;line-height:1.6;color:var(--vfh-dim);margin:0}.vfh-head-actions{display:flex;gap:8px;flex:none;flex-wrap:wrap;justify-content:flex-end;max-width:50%}
      .vfh-btn{font:500 11px/1.5 Inter,'Segoe UI',sans-serif;color:var(--vfh-ink);background:#ffffff04;border:1px solid #ffffff17;border-radius:9px;padding:9px 13px;cursor:pointer;transition:border-color .2s,background .2s,transform .2s}.vfh-btn:hover{background:#d6c4a50c;border-color:#d6c4a570}.vfh-btn:focus-visible,.vfh-node:focus-visible,.vfh-stat:focus-visible{outline:2px solid var(--vfh-gold);outline-offset:4px}.vfh-btn[data-helpers-toggle][aria-pressed=true]{border-color:#c8b98c70;background:#b7a27212;color:#ead8ad}.vfh-btn[data-helpers-toggle][aria-pressed=false]{color:#aaa79d}.vfh-btn--primary{color:#29251e;background:#deceb1;border-color:#deceb1;box-shadow:0 3px 15px #0003}.vfh-btn--primary:hover{background:#f0dfc0;border-color:#f0dfc0;transform:translateY(-1px)}
      .vfh-stage{position:relative;min-width:0;min-height:600px;border:1px solid #d6c4a51c;border-radius:18px;background:radial-gradient(ellipse at 50% 39%,#cdb58e0b,transparent 46%),radial-gradient(ellipse at 80% 60%,#749aa808,transparent 40%),linear-gradient(145deg,#222321,#1b1d1c 65%,#1f2221);box-shadow:inset 0 1px #ffffff03;isolation:isolate}
      .vfh-stage:before{content:'';position:absolute;inset:0;border-radius:inherit;background-image:radial-gradient(#e9d4ad1c .6px,transparent .8px);background-size:20px 20px;mask-image:radial-gradient(ellipse,#0008,transparent 75%);pointer-events:none}.vfh-stage:after{content:'';position:absolute;left:16px;right:16px;top:16px;bottom:16px;border:1px solid #ffffff03;clip-path:polygon(0 0,24px 0,24px 1px,1px 1px,1px 24px,0 24px,0 0,100% 0,100% 24px,calc(100% - 1px) 24px,calc(100% - 1px) 1px,calc(100% - 24px) 1px,calc(100% - 24px) 0,100% 0,100% 100%,calc(100% - 24px) 100%,calc(100% - 24px) calc(100% - 1px),calc(100% - 1px) calc(100% - 1px),calc(100% - 1px) calc(100% - 24px),100% calc(100% - 24px),100% 100%,0 100%,0 calc(100% - 24px),1px calc(100% - 24px),1px calc(100% - 1px),24px calc(100% - 1px),24px 100%,0 100%);pointer-events:none}
      .vfh-routes{position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:-1}.vfh-route{fill:none;stroke:#b8b09c26;stroke-width:1;vector-effect:non-scaling-stroke}.vfh-route--question{stroke:#e2b77765}.vfh-route--answer{stroke:#8ac7a44d}.vfh-route-light{fill:none;stroke:#d6c4a555;stroke-width:1.3;stroke-dasharray:26 370;stroke-dashoffset:var(--vfh-signal,0);vector-effect:non-scaling-stroke}.vfh-port{fill:#242622;stroke:#c9b79280;stroke-width:1;vector-effect:non-scaling-stroke}.vfh-packet{fill:var(--vfh-blue);filter:drop-shadow(0 0 4px #91b7bf80)}.vfh-packet--question{fill:var(--vfh-amber)}.vfh-packet--answer{fill:var(--vfh-green)}
      .vfh-aura{pointer-events:none;position:absolute;left:50%;top:42%;width:clamp(310px,46dvh,520px);aspect-ratio:1;transform:translate(-50%,-50%);z-index:0;opacity:.92}.vfh-aura svg{width:100%;height:100%;overflow:visible}.vfh-orbit{fill:none;stroke:var(--vfh-atom-gray-soft);stroke-width:.65}.vfh-orbit--accent{stroke:var(--vfh-atom-red-soft)}.vfh-orbit-arc{fill:none;stroke:var(--vfh-atom-red);stroke-width:1;stroke-linecap:round;stroke-dasharray:70 1060;opacity:.55}.vfh-orbit-point{fill:var(--vfh-atom-red)}.vfh-orbit-point--secondary{fill:var(--vfh-atom-gray);opacity:.85}.vfh-aura-glow{position:absolute;inset:16%;border-radius:50%;background:radial-gradient(ellipse,var(--vfh-atom-gold-soft),transparent 72%);filter:blur(12px)}.vfh-root[data-reduced=true] .vfh-orbit-arc,.vfh-root[data-reduced=true] .vfh-orbit-point{opacity:.35}
      .vfh-side-label{position:absolute;top:25px;font:500 9px/1.4 'JetBrains Mono',monospace;letter-spacing:.11em;text-transform:uppercase;color:#b4b0a4;display:flex;align-items:center;gap:9px}.vfh-side-label:before{content:'';width:12px;height:1px;background:#bba78380}.vfh-side-label--left{left:3.5%}.vfh-side-label--right{right:3.5%}.vfh-scene-caption{position:absolute;bottom:18px;left:3.5%;right:3.5%;display:flex;align-items:center;justify-content:space-between;gap:12px;font:9px/1.4 'JetBrains Mono',monospace;color:#888e84;letter-spacing:.08em}.vfh-scene-state{display:flex;align-items:center;gap:7px}.vfh-scene-state:before{content:'';width:4px;height:4px;border-radius:50%;background:#b6b69d;box-shadow:0 0 9px #d6c4a540}
      .vfh-node{position:absolute;transform:translate(-50%,-50%);width:clamp(128px,18%,198px);min-height:58px;padding:8px 12px 8px 14px;text-align:left;color:var(--vfh-ink);font:inherit;border:1px solid #b3b8a91d;border-radius:10px;background:linear-gradient(110deg,#2b2e2ae8,#242724f5);box-shadow:0 5px 20px #00000014;cursor:pointer;z-index:2;transition:border-color .2s,background .2s}.vfh-node:before{content:'';position:absolute;left:0;top:20%;bottom:20%;width:2px;background:#94b5a333;border-radius:3px}.vfh-node:hover{border-color:#d6c4a57a;background:#30342e}.vfh-node--question{border-color:#d5ad6766}.vfh-node--question:before{background:#e0b879}.vfh-node-name{display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:11.5px;line-height:1.3;font-weight:500;letter-spacing:-.01em}.vfh-node-model{display:block;font:8.5px/1.4 'JetBrains Mono',monospace;color:#ada995;margin-top:2px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.vfh-node-state{display:block;color:#abb0a3;font-size:9px;margin-top:4px;line-height:1.3}
      .vfh-center{--vfh-avatar:clamp(230px,34dvh,350px);position:absolute;left:50%;top:32%;width:32%;min-width:235px;transform:translate(-50%,-50%);display:flex;align-items:center;flex-direction:column;text-align:center}.vfh-figure{position:relative;width:var(--vfh-avatar);height:var(--vfh-avatar);flex:none}.vfh-owl{position:relative;z-index:1;display:block;width:100%!important;height:100%!important;pointer-events:none;--vabes-size:var(--vfh-avatar)!important;filter:drop-shadow(0 12px 12px #0003)}.vfh-perch{position:absolute;left:21%;right:21%;bottom:13%;height:4px;border-radius:5px;background:linear-gradient(90deg,#7f7056,#dbcaab 45%,#8f7854);box-shadow:0 2px 3px #0005}.vfh-perch:after{content:'';position:absolute;right:14%;top:3px;width:3px;height:13px;border-radius:2px;background:linear-gradient(#b9a483,#74644b)}.vfh-name{font-size:10px;letter-spacing:.22em;text-transform:uppercase;font-weight:500;color:#c1b99f;margin-top:-22px}.vfh-mode{font-size:15px;letter-spacing:-.025em;color:#eee5d5;margin-top:9px}.vfh-detail{font-size:10px;color:#a4a297;line-height:1.55;max-width:250px;margin:7px 0 13px}.vfh-center .vfh-btn{padding:8px 15px;font-size:11px}
      .vfh-stats{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));border:1px solid #ffffff0d;border-radius:12px;background:#20221f;overflow:hidden}.vfh-stat{padding:13px 18px;display:flex;align-items:center;gap:12px;text-align:left;font:inherit;color:inherit;background:none;border:0;border-right:1px solid #ffffff0d;cursor:pointer}.vfh-stat:last-child{border-right:0}.vfh-stat:hover{background:#d6c4a507}.vfh-stat b{font:400 24px/1 'JetBrains Mono',monospace;color:#e6ddcc;letter-spacing:-.07em;font-variant-numeric:tabular-nums}.vfh-stat span{font-size:10px;line-height:1.5;color:var(--vfh-dim)}.vfh-stat[data-count=pending] b{color:#e6bc7c}.vfh-stat[data-count=completed] b{color:#9bc7b0}
      .vfh-footer{display:flex;justify-content:space-between;align-items:center;gap:16px;padding:0 3px}.vfh-legend{display:flex;gap:18px;flex-wrap:wrap;color:#a6a397;font-size:9px}.vfh-legend span:before{content:'';display:inline-block;width:4px;height:4px;border-radius:50%;background:var(--vfh-blue);margin-right:6px;vertical-align:1px}.vfh-legend .vfh-legend-question:before{background:var(--vfh-amber)}.vfh-legend .vfh-legend-answer:before{background:var(--vfh-green)}.vfh-footnote{font-size:9px;color:#8b8e82;line-height:1.5;margin:0;text-align:right;max-width:420px}.vfh-root[data-animating=false] .vfh-route-light{opacity:.25}
      @media(min-width:900px) and (max-height:800px){.vfh-root{gap:10px;grid-template-rows:auto minmax(600px,1fr) auto auto}.vfh-heading{font-size:27px;margin:5px 0}.vfh-kicker{font-size:8px}.vfh-stage{min-height:600px}.vfh-node{min-height:56px;padding:7px 11px 7px 14px}.vfh-node-name{font-size:11.5px;line-height:1.25}.vfh-node-state{margin-top:3px;font-size:9px;line-height:1.3}.vfh-node-model{font-size:8px;line-height:1.25;margin-top:2px}.vfh-center{--vfh-avatar:clamp(210px,32dvh,255px)}.vfh-mode{font-size:13px;margin-top:7px}.vfh-detail{font-size:9px;margin:5px 0 10px}.vfh-name{margin-top:-19px;font-size:9px}.vfh-stat{padding:10px 16px}.vfh-stat b{font-size:21px}.vfh-side-label{top:21px;font-size:8px}.vfh-scene-caption{bottom:14px;font-size:8px}}
      .vfh-root[data-mobile=true]{grid-template-rows:auto auto auto auto}.vfh-root[data-mobile=true] .vfh-head{align-items:flex-start;flex-wrap:wrap;gap:14px}.vfh-root[data-mobile=true] .vfh-heading{font-size:26px}.vfh-root[data-mobile=true] .vfh-head-actions{width:100%;max-width:none;justify-content:flex-end}.vfh-root[data-mobile=true] .vfh-stage{height:1280px;min-height:1280px}.vfh-root[data-mobile=true] .vfh-node{width:42%;min-height:58px;padding:8px 10px 8px 11px}.vfh-root[data-mobile=true] .vfh-node-name{font-size:11px}.vfh-root[data-mobile=true] .vfh-node-model{font-size:8px}.vfh-root[data-mobile=true] .vfh-node-state{font-size:9px;margin-top:5px}.vfh-root[data-mobile=true] .vfh-center{top:30%;width:82%;--vfh-avatar:270px}.vfh-root[data-mobile=true] .vfh-aura{top:43%;width:340px;max-width:95%}.vfh-root[data-mobile=true] .vfh-side-label{font-size:8px;top:23px;left:5%;right:auto}.vfh-root[data-mobile=true] .vfh-side-label--right{top:77%}.vfh-root[data-mobile=true] .vfh-stats{grid-template-columns:repeat(2,minmax(0,1fr))}.vfh-root[data-mobile=true] .vfh-stat{padding:15px}.vfh-root[data-mobile=true] .vfh-stat:nth-child(2){border-right:0}.vfh-root[data-mobile=true] .vfh-stat:nth-child(-n+2){border-bottom:1px solid #ffffff0d}.vfh-root[data-mobile=true] .vfh-footer{align-items:flex-start;flex-direction:column;gap:10px}.vfh-root[data-mobile=true] .vfh-footnote{text-align:left}.vfh-root[data-mobile=true] .vfh-legend{gap:13px}.vfh-root[data-mobile=true] .vfh-scene-caption{font-size:8px;left:5%;right:5%}

      @media(max-width:1150px){.vfh-head{flex-direction:column;align-items:stretch;gap:12px}.vfh-head-actions{max-width:none;width:100%;justify-content:flex-start}}
      .vfh-owl{pointer-events:auto;transform:translateY(var(--vfh-hop,0px));transform-origin:50% 87%}.vfh-route--focus{stroke:#ddc8a2bb;stroke-width:1.7}.vfh-node[data-focused=true]{border-color:#d6c4a58c;background:#30352e;box-shadow:0 0 22px #d6c4a508}.vfh-stat:focus-visible{outline-offset:-4px}
      .vfh-figure>.owl-event-comic{left:50%;top:auto;bottom:86%;transform:translateX(-50%);width:230px;z-index:8;text-align:left}.vfh-figure>.owl-event-comic:before{top:auto;bottom:-6px;left:50%;transform:rotate(225deg)}
      .vfh-away{display:none;position:absolute;left:10%;right:10%;top:47%;font-size:12px;line-height:1.6;color:#b3ad9f}.vfh-figure[data-owner=native] .vfh-away,.vfh-figure[data-owner=hidden] .vfh-away,.vfh-figure[data-owner=unknown] .vfh-away{display:block}.vfh-figure[data-owner=native] .vfh-perch,.vfh-figure[data-owner=hidden] .vfh-perch,.vfh-figure[data-owner=unknown] .vfh-perch{visibility:hidden}
      .vfh-root[data-reduced=true] :is(.vfh-btn,.vfh-node){transition:none}
      .vfh-root[data-four-perches=true] .vfh-center{position:absolute;left:50%;bottom:6%;top:auto;width:min(92%,520px);min-width:0;transform:translateX(-50%);--vfh-avatar:0px}
      .vfh-root[data-four-perches=true] .vfh-center>.vfh-figure{display:none}
      .vfh-perch-row{position:absolute;inset:12px 3% 22%;pointer-events:none;z-index:1}
      .vfh-perch-slot{position:absolute;transform:translate(-50%,-50%);width:var(--vfh-slot-size,128px);height:calc(var(--vfh-slot-size,128px)*1.12);display:flex;flex-direction:column;align-items:center;justify-content:flex-end;pointer-events:none}
      .vfh-perch-slot>.vfh-figure{position:relative;width:var(--vfh-slot-size,128px);height:var(--vfh-slot-size,128px);display:block}
      .vfh-perch-slot .vfh-owl,.vfh-perch-slot>.vfh-figure>.vfh-owl{width:var(--vfh-slot-size,128px)!important;height:var(--vfh-slot-size,128px)!important;--vabes-size:var(--vfh-slot-size,128px)!important}
      .vfh-perch-slot .vfh-perch{left:14%;right:14%;bottom:10%}
      .vfh-perch-slot--hover .vfh-perch{visibility:hidden}
      .vfh-perch-slot--hover .vfh-owl{transform:translateY(-6px)}
      .vfh-perch-label{font:500 8px/1.3 'JetBrains Mono',monospace;letter-spacing:.12em;text-transform:uppercase;color:#c1b99f;margin-top:2px;max-width:120%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
      .vfh-perch-role{font:400 7px/1.25 'JetBrains Mono',monospace;letter-spacing:.04em;color:#9a9488;margin-top:1px;max-width:130%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;text-transform:none}
      .vfh-perch-slot--controller .vfh-perch-label{color:#e6ddcc}
      .vfh-perch-slot--controller .vfh-perch-role{color:#b8ae9a}
      .vfh-root[data-mobile=true][data-four-perches=true] .vfh-center{bottom:4%;width:94%}
      .vfh-root[data-mobile=true][data-four-perches=true] .vfh-perch-row{inset:10px 2% 26%}
      .vfh-node[data-signal]{animation:vfh-card-signal .6s ease-out;border-color:#d6c4a5cc;box-shadow:0 0 18px #d6c4a529}.vfh-node[data-signal=receive]{border-color:#9bc7b0cc;box-shadow:0 0 20px #9bc7b033}
      @keyframes vfh-card-signal{0%,100%{transform:translate(-50%,-50%) scale(1)}35%{transform:translate(-50%,-50%) scale(1.018)}}
      @media(prefers-reduced-motion:reduce){.vfh-node[data-signal]{animation:none;box-shadow:none}}
    `;
    doc.head.appendChild(style);
  }

  function mount(host, data, options = {}) {
    if (!host?.ownerDocument) throw new TypeError('A DOM host is required');
    const doc = host.ownerDocument, win = doc.defaultView || globalThis;
    const hadUserContent = host.hasAttribute('data-user-content');
    host.setAttribute('data-user-content', '');
    installStyle(doc);
    let language = options.language === 'en' ? 'en' : 'ru', active = options.active !== false;
    let destroyed = false, mobile = false, tight = false, view, frame = 0, lastFrame = -Infinity, phase = 0;
    let motion = true, behavior = 'balanced', inView = true, baseline = false, currentData = data, connected = !!data;
    let sceneKey = '', owner = 'home', hoverTarget = null, focusTarget = null, reaction = null, hopAt = -Infinity;
    const connections = new Map(), signals = new Map(), routeNodes = new Map(), cardNodes = new Map(), questionSeen = new Set(), workingSeen = new Set();
    const media = win.matchMedia?.('(prefers-reduced-motion: reduce)');
    const answersSeen = new Set(), freshAnswers = new Map(), packets = [];
    let nextConsoleBeat=6.5,activityIndex=0,miniSerial=0,motionAdapter=null;
    const getMotion=()=>motionAdapter||(motionAdapter=globalThis.VabesMascotMotion?.attach(owl));
    try {
      motion = win.localStorage?.getItem('tb6.owlMotion') !== '0';
      behavior = win.localStorage?.getItem('vabes.owl.behavior') || 'balanced';
    } catch {}
    const make = (tag, cls, parent, value) => {
      const el = doc.createElement(tag);
      if (cls) el.className = cls;
      if (value !== undefined) el.textContent = value;
      if (parent) parent.appendChild(el);
      return el;
    };
    const svg = (tag, attrs, parent) => {
      const el = doc.createElementNS(NS, tag);
      for (const [key, value] of Object.entries(attrs || {})) el.setAttribute(key, String(value));
      if (parent) parent.appendChild(el);
      return el;
    };
    const root = make('section', 'vfh-root', host);
    const header = make('div', 'vfh-head', root), intro = make('div', '', header);
    const kicker = make('div', 'vfh-kicker', intro), heading = make('h1', 'vfh-heading', intro), sub = make('p', 'vfh-sub', intro);
    const actions = make('div', 'vfh-head-actions', header);
    const startChatButton = make('button', 'vfh-btn vfh-btn--primary', actions);
    startChatButton.type = 'button';
    startChatButton.setAttribute('data-flow-start-chat', '');
    startChatButton.addEventListener('click', () => { try { globalThis.VabesOwlChat?.openHub?.({ agentId: 'vabes' }); } catch {} });
    const projectsButton = make('button', 'vfh-btn', actions);
    projectsButton.type = 'button';
    projectsButton.setAttribute('data-flow-projects','');projectsButton.addEventListener('click',()=>view.empty?options.onAddProject?.():options.onNavigate?.('overview'));
    const settings = make('button', 'vfh-btn', actions);
    settings.type = 'button';
    settings.addEventListener('click', () => options.onSettings?.('architect'));
    const viewport = make('div', 'vfh-workspace-viewport', root);
    viewport.setAttribute('aria-label', 'Рабочее поле графа');viewport.setAttribute('tabindex', '0');
    viewport.style.cssText='max-height:70vh;min-height:320px;overflow:auto;overscroll-behavior:contain;scrollbar-width:thin;scrollbar-color:#8f7966 #181217;border-radius:22px';
    const stage = make('div', 'vfh-stage', viewport);
    stage.style.overflow='visible';
    let mapZoom = globalThis.VabesHomeMapZoom?.mount(stage, { viewport, actions }) || null;
    let mapScenes = globalThis.VabesHomeMapScenes?.mount(stage, { root, actions, language }) || null;
    const linesStyle = doc.createElement('style');
    linesStyle.textContent = '.vfh-stage[data-lines-visible="false"] :is(.vfh-fleet-wires,.vfh-ship-coupling,.vfh-reserve-wires,.vfh-layout-wires),.vfh-stage[data-lines-visible="false"]:not([data-connection-armed]) .vfh-connection-waypoints{visibility:hidden!important;pointer-events:none!important}.vfh-stage[data-lines-visible="false"] .vfh-routes :is(path,line,polyline,polygon),.vfh-stage[data-lines-visible="false"] .vfh-object-connections :is(path,line,polyline,polygon):not([data-current-connection="true"]){visibility:hidden!important;pointer-events:none!important}.vfh-stage[data-lines-visible="false"] :is(.vfh-port,.vfh-packet){visibility:hidden!important;pointer-events:none!important}';
    doc.head.append(linesStyle);
    const linesButton = make('button', 'vfh-btn', actions);
    linesButton.type = 'button';
    linesButton.setAttribute('data-lines-toggle', '');
    let linesVisible = true;
    function showLines(value) {
      linesVisible = !!value;
      stage.dataset.linesVisible = String(linesVisible);
      linesButton.textContent = linesVisible ? 'Скрыть связи' : 'Показать связи';
      linesButton.setAttribute('aria-pressed', String(linesVisible));
    }
    linesButton.addEventListener('click', () => showLines(!linesVisible));
    showLines(linesVisible);
    const aura = make('div', 'vfh-aura', stage);
    aura.setAttribute('aria-hidden', 'true');
    make('div', 'vfh-aura-glow', aura);
    const orbitSvg = svg('svg', {viewBox: '0 0 600 600'}, aura);
    svg('circle', {cx:300, cy:300, r:182, class:'vfh-orbit'}, orbitSvg);
    svg('circle', {cx:300, cy:300, r:234, class:'vfh-orbit vfh-orbit--accent', 'stroke-dasharray':'1 9'}, orbitSvg);
    svg('ellipse', {cx:300, cy:300, rx:282, ry:162, transform:'rotate(-32 300 300)', class:'vfh-orbit vfh-orbit--accent'}, orbitSvg);
    svg('ellipse', {cx:300, cy:300, rx:198, ry:118, transform:'rotate(18 300 300)', class:'vfh-orbit'}, orbitSvg);
    const rotor = svg('g', {}, orbitSvg);
    svg('circle', {cx:300, cy:300, r:182, class:'vfh-orbit-arc'}, rotor);
    svg('circle', {cx:482, cy:300, r:2.6, class:'vfh-orbit-point'}, rotor);
    const counterRotor = svg('g', {}, orbitSvg);
    svg('circle', {cx:300, cy:66, r:2.4, class:'vfh-orbit-point vfh-orbit-point--secondary'}, counterRotor);
    function applyAtomRotors(reducedMotion) {
      const atomTx = globalThis.VabesHomeAtomMotif?.computeAtomRotorTransforms?.(phase, { reducedMotion: !!reducedMotion });
      if (!atomTx) return;
      rotor.setAttribute('transform', atomTx.primary);
      counterRotor.setAttribute('transform', atomTx.secondary);
    }
    const routes = svg('svg', {class:'vfh-routes', 'aria-hidden':'true'}, stage);routes.style.mask='none';routes.style.webkitMask='none';
    const leftLabel = make('div', 'vfh-side-label vfh-side-label--left', stage), rightLabel = make('div', 'vfh-side-label vfh-side-label--right', stage);
    const nodes = make('div', 'vfh-nodes', stage), perchRow = make('div', 'vfh-perch-row', stage), center = make('div', 'vfh-center', stage);
    const figure = make('div', 'vfh-figure', center), sharedOwl = doc.getElementById('brandOwl'), owl = sharedOwl || make('vabes-owl', 'vfh-owl', figure);
    const fourPerchApi = globalThis.VabesHomeAssistants ? null : globalThis.VabesHomeFourPerches;
    const decoOwls = [];
    if (sharedOwl) owner = globalThis.VabesDashboard?.status.presentation?.owner || 'header';
    owl.setAttribute('sound', 'off');
    owl.setAttribute('motion', 'off');
    owl.setAttribute('size', '360');
    if (!sharedOwl) { owl.setAttribute('aria-hidden', 'true'); owl.setAttribute('inert', ''); }
    owl.setAttribute('grounded', '');
    make('span', 'vfh-perch', figure).setAttribute('aria-hidden', 'true');
    let assistants=null,consoleRig=null,editor=null,fleet=null,reserves=null,boats=null,pool=null,galaxy=null,linkAnim=null;
    consoleRig=globalThis.VabesHomeConsole?.mount(figure,{owl,pinned:true,onGeometry:()=>layoutRoutes()})||null;
    assistants=globalThis.VabesHomeAssistants?.mount(stage,{figure,owl,consoleRig})||null;
    const consoleButton=make('button','vfh-btn',actions);consoleButton.type='button';consoleButton.setAttribute('data-console-toggle','');consoleButton.hidden=true;
    function labelConsole(){consoleButton.textContent=consoleRig?.visible===false?tr(language,'Показать пульт','Show console'):tr(language,'Скрыть пульт','Hide console');consoleButton.setAttribute('aria-pressed',String(consoleRig?.visible!==false));}
    consoleButton.addEventListener('click',()=>{if(!consoleRig)return;consoleRig.setVisible(consoleRig.visible===false);assistants?.reset();labelConsole();layoutRoutes();sync();});
    const helpersButton=make('button','vfh-btn',actions);helpersButton.type='button';helpersButton.setAttribute('data-helpers-toggle','');helpersButton.hidden=!assistants;
    function labelHelpers(){const shown=assistants?.visible!==false;helpersButton.textContent=tr(language,'Субагенты','Subagents');helpersButton.setAttribute('aria-pressed',String(shown));helpersButton.setAttribute('aria-label',shown?tr(language,'Скрыть субагентов','Hide subagents'):tr(language,'Показать субагентов','Show subagents'));}
    helpersButton.addEventListener('click',()=>{pool?.openPicker();});
    let nextIdleBeat=12;const pendingEnergyPress=[];
    const homeIdleScheduler=globalThis.VabesHomeOwlIdleScheduler?.createHomeOwlIdleScheduler?.()??null;
    editor=globalThis.VabesHomeLayout?.mount(stage,{actions,figure,getData:()=>currentData,onNavigate:options.onNavigate,onChange:()=>{layoutRoutes();assistants?.layout();}})||null;
    pool=globalThis.VabesHomeSphere?.mount(stage)||null;
    galaxy=globalThis.VabesHomeGalaxy?.mount(stage,{figure,owl,consoleRig,onProcessed:(event,now)=>{pendingEnergyPress.push({side:event.side||'right',id:event.id});if(pendingEnergyPress.length>8)pendingEnergyPress.shift();root.setAttribute('data-last-energy-event',event.id);}})||null;
    function hideMainShip(){consoleRig?.setVisible(false);assistants?.reset();labelConsole();layoutRoutes();sync();}function showMainShip(){consoleRig?.setVisible(true);labelConsole();layoutRoutes();sync();}doc.addEventListener('vabes-home-main-ship-hide',hideMainShip);doc.addEventListener('vabes-home-main-ship-show',showMainShip);
    function onFleetReady() {
      if (!stage.dataset.homeCrewReady) {
        // Crew count is changed only by the explicit user control.
        stage.dataset.homeCrewReady = '1';
      }
      // Saved positions are changed only by an explicit arrangement action.
      globalThis.VabesHomeDefaultMesh?.apply?.(stage, { forceLayout: true });
      linkAnim?.ensureSocialMesh?.();
    }
    function showFleetCrew(){assistants?.setVisible(true);labelHelpers();assistants?.layout();}
    doc.addEventListener('vabes-home-fleet-ready', onFleetReady);
    doc.addEventListener('vabes-home-fleet-ready', showFleetCrew);
    fleet=globalThis.VabesHomeFleet?.mount(stage,{figure,owl,consoleRig})||null;editor?.organizeControls?.();reserves=globalThis.VabesHomeReserves?.mount(stage)||null;boats=globalThis.VabesBoatVisits?.mount(stage)||null;linkAnim=globalThis.VabesHomeLinkAnim?.mount(stage)||null;
    const away = make('span', 'vfh-away', figure);
    const companionName=make('div','vfh-name',center,'Vabes');
    function labelCompanion(){const id=assistants?.mainId||globalThis.VabesMascotPreferences?.read?.().profile?.heroId,hero=globalThis.VabesTeamArt?.characters?.find(item=>item.id===id);companionName.textContent=hero?(language==='en'?hero.nameEn:hero.nameRu):'Vabes';}
    let fourPerchLang = '';
    let fourPerchLayoutKey = '';
    function mountFourPerches() {
      if (!fourPerchApi?.layoutFourHomePerches) {
        root.removeAttribute('data-four-perches');
        fourPerchLayoutKey = '';
        perchRow.replaceChildren();
        if (figure.parentNode !== center) center.insertBefore(figure, center.firstChild);
        return;
      }
      const layout = fourPerchApi.layoutFourHomePerches({ mobile });
      const layoutKey = `${mobile}|${language}|${layout.map((s) => s.id).join(',')}`;
      if (layoutKey === fourPerchLayoutKey && perchRow.children.length === layout.length) return;
      fourPerchLayoutKey = layoutKey;
      root.setAttribute('data-four-perches', 'true');
      const roster = fourPerchApi.fourHomeRoster?.(language) || [];
      perchRow.replaceChildren();
      while (decoOwls.length) decoOwls.pop()?.remove?.();
      for (const slot of layout) {
        const slotEl = make('div', 'vfh-perch-slot' + (slot.controller ? ' vfh-perch-slot--controller' : '') + (slot.hover ? ' vfh-perch-slot--hover' : ''), perchRow);
        slotEl.style.left = slot.leftPct + '%';
        slotEl.style.top = slot.topPct + '%';
        slotEl.style.setProperty('--vfh-slot-size', slot.sizePx + 'px');
        slotEl.setAttribute('data-character', slot.id);
        slotEl.setAttribute('data-theme', slot.theme);
        if (slot.controller) slotEl.appendChild(figure);
        else {
          const host = make('div', 'vfh-figure');
          const deco = make('vabes-owl', 'vfh-owl vfh-owl--deco', host);
          deco.setAttribute('sound', 'off');
          deco.setAttribute('motion', 'off');
          deco.setAttribute('size', String(slot.sizePx));
          deco.setAttribute('aria-hidden', 'true');
          deco.setAttribute('inert', '');
          deco.setAttribute('data-mascot-theme', slot.theme);
          slotEl.appendChild(host);
          make('span', 'vfh-perch', host).setAttribute('aria-hidden', 'true');
          decoOwls.push(deco);
          globalThis.VabesMascotMotion?.attach?.(deco, { theme: slot.theme, isPaused: () => true });
        }
        const member = roster.find(r => r.id === slot.id);
        const formatLabels = fourPerchApi.formatFourPerchSlotLabels || ((m) => ({ nameText: m?.name || slot.id, roleText: m?.role || '', ariaLabel: m?.name || slot.id }));
        const labels = formatLabels({ ...member, controller: slot.controller });
        slotEl.setAttribute('aria-label', labels.ariaLabel);
        make('div', 'vfh-perch-label', slotEl, labels.nameText);
        if (labels.roleText) make('div', 'vfh-perch-role', slotEl, labels.roleText);
      }
      fourPerchLang = language;
    }
    function syncFourPerchLabels() {
      if (!root.hasAttribute('data-four-perches') || !fourPerchApi?.fourHomeRoster || fourPerchLang === language) return;
      const roster = fourPerchApi.fourHomeRoster(language);
      const formatLabels = fourPerchApi.formatFourPerchSlotLabels;
      for (const el of perchRow.children) {
        const id = el.getAttribute('data-character');
        const member = roster.find(r => r.id === id);
        if (!member) continue;
        const controller = el.classList.contains('vfh-perch-slot--controller');
        const labels = formatLabels ? formatLabels({ ...member, controller }) : { nameText: member.name, roleText: member.role, ariaLabel: member.name };
        el.setAttribute('aria-label', labels.ariaLabel);
        const nameNode = el.querySelector?.('.vfh-perch-label');
        if (nameNode) nameNode.textContent = labels.nameText;
        let roleNode = el.querySelector?.('.vfh-perch-role');
        if (labels.roleText) {
          if (!roleNode) roleNode = make('div', 'vfh-perch-role', el);
          roleNode.textContent = labels.roleText;
        } else if (roleNode) roleNode.remove();
      }
      fourPerchLang = language;
    }
    const centerButton=make('button','vfh-btn',actions);centerButton.type='button';centerButton.setAttribute('data-flow-questions','');
    centerButton.addEventListener('click',()=>view.empty&&!view.counts.pending?options.onAddProject?.():options.onNavigate?.('decisions'));
    const caption = make('div', 'vfh-scene-caption', stage), sceneState = make('span', 'vfh-scene-state', caption), sceneLabel = make('span', '', caption);
    const stats = make('div', 'vfh-stats', root), statValues = new Map();
    for (const [key, target] of [['working','lanes'], ['pending','decisions'], ['queued','decisions'], ['completed','decisions']]) {
      const stat = make('button', 'vfh-stat', stats);
      stat.type = 'button';
      stat.setAttribute('data-count', key);
      stat.addEventListener('click', () => options.onNavigate?.(target));
      statValues.set(key, {value:make('b', '', stat), label:make('span', '', stat)});
    }
    const footer = make('div', 'vfh-footer', root), legend = make('div', 'vfh-legend', footer), note = make('p', 'vfh-footnote', footer);

    function canAnimate() { return !destroyed && connected && active && inView && !doc.hidden && !media?.matches && motion && behavior !== 'calm'; }
    function point(index, count, side) {
      if(globalThis.VabesHomeAssistants?.officeMetrics){const a=stage.getBoundingClientRect(),m=globalThis.VabesHomeAssistants.officeMetrics({width:a.width,figure:figure.getBoundingClientRect(),mediumCount:assistants?.roster?.filter(h=>h.kind==='medium').length||4}),w=mobile?600:1000,bh=mobile?1000:590;const x=m.phone?(index%2?.75:.25):(side==='left'?(m.wide?.135:.24):(m.wide?.865:.76)),y=(side==='left'?m.cardsTop:m.providerTop)+(m.phone?Math.floor(index/2)*90:index*92);return {x:x*w,y:y/a.height*bh};}
      if (mobile) return {x:index % 2 ? 450 : 150, y:(side === 'left' ? 100 : 830) + Math.floor(index / 2) * (side==='left'?98:90)};
      return {x:side === 'left' ? 135 : 865, y:count === 1 ? 290 : 115 + index * (365 / Math.max(1, count - 1))};
    }
    function renderScene() {
      const key = JSON.stringify([language, mobile, view.nodes, view.decisions, [...freshAnswers.keys()]]);
      if (key === sceneKey) return;
      sceneKey = key;
      const focusedNode = doc.activeElement?.getAttribute?.('data-flow-node');
      nodes.replaceChildren();
      routes.replaceChildren();
      packets.length = 0;consoleRig?.reset();assistants?.reset();connections.clear();signals.clear();routeNodes.clear();cardNodes.clear();
      routes.setAttribute('viewBox', mobile ? '0 0 600 1000' : '0 0 1000 590');
      routes.setAttribute('preserveAspectRatio', 'none');
      const centerPoint = fourPerchApi?.resolveFourPerchCenterPoint?.({ mobile }) || (mobile ? {x:300, y:420} : {x:500, y:245});
      for (const [side, items] of [['left', view.left], ['right', view.right]]) for (const [index, node] of items.entries()) {
        const p = point(index, items.length, side);
        const end = {x:p.x + (mobile ? (p.x < 300 ? 105 : -105) : side === 'left' ? 100 : -100), y:p.y};
        const start = {x:centerPoint.x + (side === 'left' ? -65 : 65), y:centerPoint.y}, mid = (start.x + end.x) / 2;
        const question = view.decisions.filter(d => !d.answered && d.displaySourceId === node.id);
        const answered = view.decisions.filter(d => d.answered && d.displaySourceId === node.id);
        const d = `M ${start.x} ${start.y} C ${mid} ${start.y}, ${mid} ${end.y}, ${end.x} ${end.y}`;
        const path = svg('path', {d, 'data-channel':side, class:'vfh-route' + (question.length ? ' vfh-route--question' : answered.length ? ' vfh-route--answer' : '')}, routes);
        path.setAttribute('data-base-class',path.getAttribute('class'));routeNodes.set(node.id,path);
        const light = svg('path', {d, 'data-channel':side, class:'vfh-route-light',opacity:0}, routes);
        const port=svg('circle', {cx:end.x, cy:end.y, r:4, class:'vfh-port','data-route-source':node.id}, routes),handle=svg('path',{d,class:'vfh-route-handle','data-route-source':node.id},routes);
        const energy=['vfh-card-energy-halo','vfh-card-energy-core'].map(cls=>svg('path',{d,class:cls,'data-channel':side,'data-decorative':'power'},routes)),outlet=null;
        const travel=svg('path',{d,fill:'none',stroke:'none','data-travel-route':node.id},routes),gradientId='vfh-card-feed-'+side+'-'+index,feedGradient=svg('linearGradient',{id:gradientId,gradientUnits:'userSpaceOnUse'},routes),feedStops=[0,.12,1].map(offset=>svg('stop',{offset},feedGradient));connections.set(node.id,{start,end,mid,path,light,travel,port,handle,energy,outlet,feedGradient,feedStops,gradientId,id:node.id,side,slot:items.length===1?1:Math.round(index/(items.length-1)*2)});
        const button = make('button', 'vfh-node' + (question.length ? ' vfh-node--question' : ''), nodes);
        button.type = 'button';cardNodes.set(node.id,button);button.setAttribute('data-console-side',side);
        const badge=make('span','vfh-node-icon',button);badge.setAttribute('aria-hidden','true');
        const icons=globalThis.VabesProjectIcons,iconId=node.aggregate?'app':icons?.valid(node.icon)?node.icon:icons?.suggest(node.name)||'app';
        badge.setAttribute('data-icon-kind',node.kind==='provider'&&!node.aggregate?node.provider:iconId);
        badge.innerHTML=node.kind==='provider'&&!node.aggregate?globalThis.VabesProviderLogos?.markup(node.provider)||icons?.svg('code')||'':icons?.svg(iconId)||'';
        const target={id:node.id,x:(p.x-(mobile?300:500))/(mobile?300:500),y:(p.y-(mobile?420:245))/(mobile?500:295)};
        button.addEventListener('pointerenter',()=>{hoverTarget=target;highlight();void globalThis.VabesDashboard?.interactionCue();});
        button.addEventListener('pointerleave',()=>{hoverTarget=null;highlight();});
        button.addEventListener('focus',()=>{focusTarget=target;highlight();void globalThis.VabesDashboard?.interactionCue();});
        button.addEventListener('blur',()=>{focusTarget=null;highlight();});
        button.style.left = p.x / (mobile ? 600 : 1000) * 100 + '%';
        button.style.top = p.y / (mobile ? 1000 : 590) * 100 + '%';
        button.setAttribute('data-flow-node', node.id);button.setAttribute('data-layout-kind',side==='left'?'project':'agent');
        button.addEventListener('click', () => options.onNavigate?.(node.pending || node.completed ? 'decisions' : 'overview', {project:node.key, provider:node.provider, model:node.model,models:node.models?.map(group=>group.model),laneNumbers:node.laneNumbers?.slice(),providers:node.providers?.slice()}));
        make('span', 'vfh-node-name', button, node.name);
        const modelLabel=group=>(group.model||tr(language,'Модель из CLI','Model from CLI'))+(node.models.length>1?' · '+group.working+'/'+group.total:'');
        if(node.kind==='provider'&&!node.aggregate){
          for(const group of node.models.slice(0,2))make('span','vfh-node-model',button,modelLabel(group));
          if(node.models.length>2)make('span','vfh-node-model',button,tr(language,'Ещё моделей: ','More models: ')+(node.models.length-2));
        }else make('span', 'vfh-node-model', button, node.aggregate ? tr(language,'Все данные сохранены','All counts included') : tr(language,'ПРОЕКТ / '+node.total+' исполн.','PROJECT / '+node.total+' agents'));
        make('span', 'vfh-node-state', button, node.pending ? tr(language,'Вопросов: '+node.pending+' · передано '+node.queued,'Questions: '+node.pending+' · queued '+node.queued) : node.completed ? tr(language,'Записано ответов: '+node.completed,'Recorded answers: '+node.completed) : node.total ? tr(language,'В работе '+node.working+' из '+node.total,'Working '+node.working+' of '+node.total) : tr(language,'Пока без исполнителей','No agents yet'));
        button.title = node.aggregate ? node.members.join(', ') : node.kind==='provider'?node.name+'\n'+node.models.map(group=>(group.model||tr(language,'Модель из CLI','Model from CLI'))+' · '+tr(language,'в работе ','working ')+group.working+'/'+group.total+(group.pending?' · '+tr(language,'вопросов ','questions ')+group.pending:'')+(group.completed?' · '+tr(language,'ответов ','answers ')+group.completed:'')).join('\n'):node.name;
        editor?.applyCard(button);
        if (focusedNode === node.id) button.focus?.({preventScroll:true});

      }
      layoutRoutes();
    }
    function layoutRoutes(){
      if(destroyed)return;
      if(globalThis.VabesHomeAssistants?.officeMetrics){const a=stage.getBoundingClientRect(),m=globalThis.VabesHomeAssistants.officeMetrics({width:a.width,figure:figure.getBoundingClientRect(),mediumCount:assistants?.roster?.filter(h=>h.kind==='medium').length||4});const rows=Math.max(view?.left?.length||0,view?.right?.length||0,1),pixels=(!m.wide&&!m.phone?Math.max(m.height,m.cardsTop+(rows-1)*92+95):m.height)+'px';if(stage.style.height!==pixels){stage.style.height=pixels;stage.style.minHeight=pixels;sceneKey='';}center.style.top=m.mainTop+'px';const left=stage.querySelector('.vfh-side-label--left'),right=stage.querySelector('.vfh-side-label--right');if(left)left.style.top=(m.cardsTop-55)+'px';if(right)right.style.top=(m.providerTop-55)+'px';}
      pool?.fit?.();
      const area=routes.getBoundingClientRect();if(!area.width||!area.height)return;
      root.style.setProperty('--vfh-main-limit',Math.max(187.36,Math.min(319.61,area.width*.37471)).toFixed(2)+'px');
      const width=mobile?600:1000,height=mobile?1000:590;
      for(const [id,link]of connections){
        const nodeBox=cardNodes.get(id)?.getBoundingClientRect(),target=globalThis.VabesHomeConnections?.get(id),targetEl=target?.kind==='card'?cardNodes.get(target.cardId):target?.kind==='ship'?[...stage.querySelectorAll('[data-ship-id]')].find(n=>n.dataset.shipId===target.shipId):target?.kind==='agent'?[...stage.querySelectorAll('[data-helper-id]')].find(n=>'hero:'+n.dataset.helperId===target.heroId):target?.kind==='sphere'?stage.querySelector('[data-owl-sphere]'):target?.kind==='architect'?stage.querySelector('.vfh-console'):null,targetRect=targetEl?.getBoundingClientRect();const linked=globalThis.VabesHomeLayout?.connected(id)!==false&&!globalThis.VabesHomeConnections?.isDisconnected?.(id)&&!!nodeBox?.width&&!!nodeBox?.height&&(!target||!['card','ship','agent','sphere','architect'].includes(target.kind)||!!targetRect?.width&&!!targetRect?.height);link.path.style.display=linked?'':'none';link.light.style.display=linked?'':'none';link.port.style.display=linked?'':'none';if(link.handle)link.handle.style.display=linked?'':'none';for(const path of link.energy||[])path.style.display=linked?'':'none';if(link.outlet)link.outlet.style.display=linked?'':'none';if(!linked)continue;
        if(globalThis.VabesHomeAssistants?.officeMetrics){const items=link.side==='left'?view.left:view.right,index=items.findIndex(item=>item.id===id),p=point(Math.max(0,index),items.length,link.side),card=cardNodes.get(id);if(card){card.style.left=p.x/width*100+'%';card.style.top=p.y/height*100+'%';editor?.applyCard(card);}}
        const junction=fleet?.entry?.(link.side,link.slot),routing=globalThis.VabesHomeRouting?.resolve(id,currentData),storedDestination=globalThis.VabesHomeConnections?.get(id),destination=storedDestination?.kind==='auto'?null:storedDestination;
        const cardBox=cardNodes.get(id)?.getBoundingClientRect(),targetBox=destination?.kind==='card'&&destination.cardId!==id?cardNodes.get(destination.cardId)?.getBoundingClientRect():null;
        const via=(!destination?(routing?.heroIds||[]):[]).map(hero=>{
          const craft=stage.querySelector('.vfh-map-ship[data-pilot-id="'+hero+'"]'),r=craft?.getBoundingClientRect();if(!r?.width)return null;
          const left=(cardBox?.left||0)<r.left+r.width/2;return {id:hero,x:r.left+r.width*(left?.16:.84),y:r.top+r.height*.46};
        }).filter(Boolean);
        if(destination?.kind==='agent'){
          const hero=String(destination.heroId||'').replace(/^hero:/,''),actor=stage.querySelector('.vfh-helper[data-helper-id="'+hero+'"]'),r=actor?.getBoundingClientRect();
          if(r?.width)via.push({id:'hero:'+hero,x:r.left+r.width/2,y:r.top+r.height*.62});
        }
        if(destination?.kind==='ship'){
          const craft=stage.querySelector?.('.vfh-map-ship[data-ship-id="'+destination.shipId+'"]'),r=craft?.getBoundingClientRect();
          if(r?.width)via.push({id:destination.shipId,x:r.left+r.width/2,y:r.top+r.height*.46});
        }
        const bends=(globalThis.VabesHomeConnections?.waypoints?.(id)||[]).map(p=>({x:p.x*width,y:p.y*height}));
        const directSphere=destination?.kind==='sphere',sphereBend=bends[0],sphereAim=sphereBend?{x:area.left+sphereBend.x*area.width/width,y:area.top+sphereBend.y*area.height/height}:cardBox?{x:cardBox.left+cardBox.width/2,y:cardBox.top+cardBox.height/2}:null;
        const spherePort=directSphere&&sphereAim?pool?.port?.(sphereAim):null;
        const targetPort=targetBox?.width?{x:targetBox.left+targetBox.width*((cardBox?.left||0)<targetBox.left?0:1),y:targetBox.top+targetBox.height/2}:null;
        const source=spherePort||targetPort||via[0]||(destination?.kind==='architect'?null:junction)||consoleRig?.port(link.side,link.slot);
        link.directSphere=directSphere;link.destination=destination;const linkLook=globalThis.VabesHomeConnections?.linkAppearance?.(id,storedDestination);link.colorSide=linkLook?.channel==='right'?'right':linkLook?.channel==='left'?'left':link.side;for(const line of [link.path,link.light,...(link.energy||[])])line.setAttribute('data-channel',link.colorSide);link.path.setAttribute('data-origin',directSphere?'sphere':targetPort?'card':via.length?'agent':junction?'fleet':'ship');
        link.path.setAttribute('data-via',via.map(v=>v.id).join(','));link.roleHeroes=via.map(v=>v.id);link.roleSummary=routing?.summaryRu||'';
        if(source){link.start.x=(source.x-area.left)*width/area.width;link.start.y=(source.y-area.top)*height/area.height;}
        else{const centerPoint=fourPerchApi?.resolveFourPerchCenterPoint?.({mobile})||(mobile?{x:300,y:420}:{x:500,y:245});link.start.x=centerPoint.x+(link.side==='left'?-65:65);link.start.y=centerPoint.y;}
        const box=cardNodes.get(id)?.getBoundingClientRect();if(!box||!box.width||!box.height)continue;
        const cx=(box.left+box.width/2-area.left)*width/area.width,cy=(box.top+box.height/2-area.top)*height/area.height;
        const facing=link.start.x>=cx?1:-1;cardNodes.get(id)?.setAttribute('data-console-side',facing>0?'left':'right');
        link.end.x=cx+facing*box.width*width/area.width/2;link.end.y=cy;link.mid=(link.start.x+link.end.x)/2;
        const d=`M ${link.start.x} ${link.start.y} C ${link.mid} ${link.start.y}, ${link.mid} ${link.end.y}, ${link.end.x} ${link.end.y}`;
        link.path.setAttribute('d',d);link.light.setAttribute('d',d);link.path.setAttribute('data-flow-route',id);link.port.setAttribute('cx',link.end.x+facing*12*width/area.width);link.port.setAttribute('cy',link.end.y);
        const boss=consoleRig?.port(via.length?(via.at(-1).x<area.left+area.width/2?'left':'right'):link.side,link.slot),asPoint=p=>({x:(p.x-area.left)*width/area.width,y:(p.y-area.top)*height/area.height});
        const orb=stage.querySelector?.('[data-owl-sphere]')?.getBoundingClientRect();
        const well=orb?{x:(orb.left+orb.width/2-area.left)*width/area.width,y:(orb.top+orb.height/2-area.top)*height/area.height,rx:orb.width*.29*width/area.width,ry:orb.height*.29*height/area.height}:null;
        const branchPoints=[link.start,...bends,link.end];
        const routePoints=directSphere||targetPort?branchPoints:[boss?asPoint(boss):link.start,...(via.length?[...via].reverse().map(asPoint):junction?[asPoint(junction)]:[]),...branchPoints];
        const branchRoute=globalThis.VabesRouteGeometry?.path(branchPoints,{well})||d;
        link.routePoints=routePoints;link.branchPoints=branchPoints;link.well=well;
        link.path.setAttribute('d',branchRoute);link.handle?.setAttribute('d',branchRoute);cardNodes.get(id)?.setAttribute('data-route-summary',link.roleSummary);
        if(link.feedGradient){link.feedGradient.setAttribute('x1',link.start.x);link.feedGradient.setAttribute('y1',link.start.y);link.feedGradient.setAttribute('x2',link.end.x);link.feedGradient.setAttribute('y2',link.end.y);for(const [i,stop]of link.feedStops.entries()){stop.setAttribute('stop-color',link.colorSide==='right'?'#80cfff':'#f2cf8e');stop.setAttribute('stop-opacity','1');}for(const line of link.energy||[])line.style.stroke='url(#'+link.gradientId+')';}
         for(const path of link.energy||[])path.setAttribute('d',link.path.getAttribute('d'));if(link.outlet){link.outlet.setAttribute('cx',link.start.x);link.outlet.setAttribute('cy',link.start.y);}for(const packet of packets)if(packet.id===id)packet.mid=link.mid;
      }
      for(const link of connections.values())routes.append(link.port);
      function connectedRoute(link,seen=new Set()){
        if(seen.has(link.id))return link.routePoints||[link.start,link.end];
        seen.add(link.id);
        const parent=link.destination?.kind==='card'?connections.get(link.destination.cardId):null;
        return parent&&!seen.has(parent.id)?[...connectedRoute(parent,seen),...(link.branchPoints||[])]:link.routePoints||[link.start,link.end];
      }
      for(const link of connections.values()){
        const route=globalThis.VabesRouteGeometry?.path(connectedRoute(link),{well:link.well})||link.path.getAttribute('d');
        link.travel?.setAttribute('d',route);link.light.setAttribute('d',route);
      }
      assistants?.layout();editor?.layoutExtras();galaxy?.layout();fleet?.layout();globalThis.VabesHomeConnections?.layout?.(stage);
    }
    function signal(id,kind,now){
      galaxy?.pulse(kind);
      if(!canAnimate())return;const card=cardNodes.get(id);if(!card)return;
      card.setAttribute('data-signal',kind);signals.set(id,now+650);
    }
    function render() {
      if (destroyed) return;
      view = derive(currentData, {language, maxNodes:mobile || tight ? 8 : 10});
      root.setAttribute('data-mobile', String(mobile));
      root.setAttribute('data-reduced', String(!!media?.matches));
      root.setAttribute('aria-label', tr(language,'Рабочий поток Vabes','Vabes workflow'));
      kicker.textContent = tr(language,'VABES / ЦЕНТР УПРАВЛЕНИЯ','VABES / COMMAND CENTER');
      heading.textContent = tr(language,'Проекты, циклы и решения','Everything connected. Everything under control.');
      sub.textContent = tr(language,'Агенты строят. Vabes следит. Решаете вы — днём и ночью.','Agents build. Vabes keeps watch. You decide — day and night.');
      startChatButton.textContent = tr(language, 'Начать', 'Start');
      startChatButton.title = tr(language, 'Открыть чат с командой Vabes', 'Open the Vabes team chat');
      startChatButton.setAttribute('aria-label', startChatButton.title);
      projectsButton.textContent = tr(language,'Проекты ↗','Projects ↗');
      settings.textContent = tr(language,'Режим архитектора','Architect mode');labelConsole();labelCompanion();labelHelpers();
      leftLabel.textContent = tr(language,'01 / Проекты','01 / Projects');
      rightLabel.textContent = tr(language,'02 / AI-исполнители','02 / AI agents');
      centerButton.textContent=view.counts.pending?tr(language,'Открыть вопросы · '+view.counts.pending,'Open questions · '+view.counts.pending):view.empty?tr(language,'Добавить проект','Add project'):tr(language,'Открыть вопросы','Open questions');centerButton.title=tr(language,'Вопросы: '+view.counts.pending,'Questions: '+view.counts.pending);centerButton.setAttribute('aria-label',centerButton.title);
      sceneState.textContent = view.empty ? tr(language,'ГОТОВ К ПОДКЛЮЧЕНИЮ','READY TO CONNECT') : view.counts.working ? tr(language,'РАБОЧИЙ ПОТОК АКТИВЕН','WORKFLOW ACTIVE') : tr(language,'В ОЖИДАНИИ ЗАДАЧ','STANDING BY');
      sceneLabel.textContent = tr(language,'ЛОКАЛЬНО · СОВА НА ДЕЖУРСТВЕ','LOCAL · THE OWL IS ON WATCH');
      if (ownsOwl()) {if(owl.getAttribute('lang')!==language)owl.setAttribute('lang',language);if(owl.mood!==view.center.emotion)owl.setEmotion?.(view.center.emotion);owl.setWaiting?.(view.counts.pending > 0);}
      syncFourPerchLabels();
      renderScene();editor?.refresh();
      for (const [key, ru, en] of [['working','В работе','Working'], ['pending','Ждут решения','Need a decision'], ['queued','Передано на разбор','Queued for review'], ['completed','Записано ответов','Recorded answers']]) {
        const stat = statValues.get(key);
        stat.value.textContent = String(view.counts[key]);
        stat.label.textContent = tr(language, ru, en);
      }
      legend.replaceChildren();
      const markers = globalThis.VabesHomeConnections?.markers;
      if (markers?.length) {
        for (const marker of markers) {
          const span = make('span', '', legend, language === 'en' ? marker.en : marker.ru);
          span.dataset.linkMarker = marker.id;
          span.style.setProperty('--vfh-legend-dot', marker.stroke);
        }
      } else {
        make('span', 'vfh-legend-question', legend, tr(language,'Вопрос','Question'));
        make('span', 'vfh-legend-answer', legend, tr(language,'Записанный ответ','Recorded answer'));
        make('span', '', legend, tr(language,'Работа AI','AI activity'));
      }
      note.textContent = view.empty ? tr(language,'Добавьте свой проект — здесь появится его рабочий поток.','Add a project to see your workflow here.') : tr(language,'Передача на разбор ещё не означает ответ.','A handoff is not a recorded answer.');
      sync();
    }
    function bezier(packet, t) {
      const a = 1 - t, {start:s, end:e, mid:m} = packet;
      return {x:a*a*a*s.x+3*a*a*t*m+3*a*t*t*m+t*t*t*e.x, y:a*a*a*s.y+3*a*a*t*s.y+3*a*t*t*e.y+t*t*t*e.y};
    }
    function packetPoint(packet,t){
      if(packet.travel?.getPointAtLength){const length=packet.travel.getTotalLength();if(length>0)return packet.travel.getPointAtLength(length*(packet.reverse?1-t:t));}
      const trunk=fleet?.toShip;if(!trunk)return bezier(packet,packet.reverse?1-t:t);
      const onTrunk=packet.reverse?t>=.7:t<.3;
      if(!onTrunk)return bezier(packet,packet.reverse?1-t/.7:(t-.3)/.7);
      const v=packet.reverse?(t-.7)/.3:1-t/.3,point=fleet.toShip(packet.side,packet.slot,v);
      if(!point)return bezier(packet,packet.reverse?1-t:t);
      const box=routes.getBoundingClientRect(),w=mobile?600:1000,h=mobile?1000:590;
      return {x:(point.x-box.left)*w/box.width,y:(point.y-box.top)*h/box.height};
    }
    function tick(now) {
      frame = 0;
      if (!canAnimate()) return;
      if (now - lastFrame >= 1000 / 30) {
        globalThis.VabesHomeConnections?.layout?.(stage);
        const dt = Math.min(.1, (now - lastFrame) / 1000) || 1/30;
        lastFrame = now;
        phase += dt;
        if(reaction&&now-reaction.at>2600){reaction=null;root.removeAttribute('data-reaction');root.removeAttribute('data-reaction-source');highlight();}
        const target=focusTarget||hoverTarget||reaction;
        const adapter=getMotion(),canPress=ownsOwl()&&consoleRig?.visible!==false&&!adapter?.director?.listening&&!adapter?.director?.active&&(owl.talkTarget||0)<.025&&(owl.flight||0)<.03&&!owl.liftInfo;
        if(consoleRig&&phase>=nextConsoleBeat){nextConsoleBeat=phase+(behavior==='playful'?2.0:3.4);const workers=view.nodes.filter(node=>node.working>0);if(workers.length&&canPress){const node=workers[activityIndex++%workers.length];dispatchPacket(node,'activity',now);}}
        if(canPress&&phase>=nextIdleBeat){
          const idlePick=homeIdleScheduler?.pickNext?.({phase,workingCount:view.counts.working,reducedMotion:media?.matches===true,directorActive:!!adapter?.director?.active,directorListening:!!adapter?.director?.listening,talkTarget:owl.talkTarget,flight:owl.flight,liftInfo:!!owl.liftInfo});
          if(idlePick?.sceneId){nextIdleBeat=idlePick.nextBeat;adapter?.play(idlePick.sceneId);}
        }
        fleet?.tick(now);reserves?.tick(now);boats?.tick(now,{active:canAnimate()});galaxy?.tick(now);linkAnim?.tick(now);if(pendingEnergyPress.length&&ownsOwl()&&!adapter?.director?.listening&&(owl.talkTarget||0)<.025&&(owl.flight||0)<.03){adapter?.stop();consoleRig?.receive(pendingEnergyPress.shift().side,now);nextIdleBeat=phase+16;}
        const consoleCue=consoleRig?.tick(now,{actuate:canPress,owned:ownsOwl(),theme:adapter?.theme||'natural'});adapter?.setConsolePress(consoleCue||{amount:0});assistants?.tick(now,{animate:canAnimate(),owned:true});
        if(ownsOwl()){
          const gazeTarget=focusTarget||reaction;if(gazeTarget&&owl.pointer){owl.pointer.x=Math.max(-.8,Math.min(.8,gazeTarget.x||0));owl.pointer.y=Math.max(-.65,Math.min(.65,gazeTarget.y||0));}
          const hop=consoleRig?2:(now-hopAt)/540;
          owl.style.setProperty?.('--vfh-hop',hop>=0&&hop<1?(-Math.sin(Math.PI*hop)*9).toFixed(2)+'px':'0px');
          owl.draw?.(now / 1000, dt, true);globalThis.VabesCrewMotion?.leadIdle(owl,adapter,now/1000,consoleCue?.amount||0);globalThis.VabesAgentSettings?.animate(globalThis.VabesMascotPreferences?.read?.().profile?.heroId||'01-vabes',owl,now/1000);
        }
        applyAtomRotors(media?.matches === true || root.getAttribute('data-reduced') === 'true');
        routes.style.setProperty?.('--vfh-signal', String(-phase*48));
        for(const link of connections.values()){const lit=Number(link.energyUntil)>now;link.light.setAttribute('opacity',lit?'.85':'0');link.light.style.strokeDashoffset=((link.incoming?1:-1)*phase*48).toFixed(2);link.port.setAttribute('data-lit',String(lit));for(let i=0;i<(link.energy?.length||0);i++){link.energy[i].setAttribute('d',link.path.getAttribute('d'));}}
        let answeredActive = false;
        for (const packet of packets) {
          if(globalThis.VabesHomeConnections?.isDisconnected?.(packet.id)||connections.get(packet.id)?.path.style.display==='none'){packet.dot.setAttribute('opacity','0');packet.done=true;continue;}
          const t=(now-(packet.departure??packet.began+180))/1050;
          if(t<0){packet.dot.setAttribute('opacity','0');continue;}
          if(t>=1){packet.dot.setAttribute('opacity','0');if(!packet.done){if(packet.reverse){galaxy?.pulse('receive');if(galaxy?.receive&&packet.event)galaxy.receive(packet.event,now);else consoleRig?.receive(packet.side,now);consoleRig?.press?.(packet.side,packet.kind||'activity',now);if(ownsOwl()){owl.acknowledge?.();owl.pulse?.();}doc.dispatchEvent(new CustomEvent('vabes-home-link-anim',{detail:{from:packet.roleHeroes?.[0]||'architect:main',to:packet.roleHeroes?.[1]||packet.id,kind:packet.kind==='question'?'argue':packet.kind==='answer'?'fun':'tease'}}));}else{signal(packet.id,'receive',now);consoleRig?.press?.(packet.side,'activity',now);}packet.dot.setAttribute('title',packet.event?.summary||packet.kind||'сигнал');}packet.done=true;continue;}
          if(packet.kind==='answer')answeredActive=true;
          const p = packetPoint(packet,t);
          packet.dot.setAttribute('cx', p.x.toFixed(2));
          packet.dot.setAttribute('cy', p.y.toFixed(2));
          packet.dot.setAttribute('opacity', String(Math.min(1,t*12,(1-t)*12) * (packet.kind === 'work' ? .7 : .95)));
        }
        for(const [id,until]of signals)if(now>=until){cardNodes.get(id)?.removeAttribute('data-signal');signals.delete(id);}
        for(let i=packets.length-1;i>=0;i--)if(packets[i].done){packets[i].dot.remove();packets.splice(i,1);}
        if (ownsOwl() && !answeredActive && owl.mood === 'happy') { owl.setEmotion?.(view.center.emotion); owl.acknowledge?.(); }
      }
      frame = win.requestAnimationFrame(tick);
    }
    function sync() {
      if (frame) win.cancelAnimationFrame(frame);
      frame = 0;
      root.setAttribute('data-animating', String(canAnimate()));
      if (canAnimate()) {
        lastFrame = win.performance?.now?.() ?? 0;
        frame = win.requestAnimationFrame(tick);
      } else {
        boats?.reset();galaxy?.reset();pendingEnergyPress.length=0;consoleRig?.reset();assistants?.reset();assistants?.tick(win.performance?.now?.()??0,{animate:false,owned:true});nextConsoleBeat=phase+6.5;for(const packet of packets)packet.dot.remove();packets.length=0;
        const adapter=getMotion();adapter?.setConsolePress({amount:0});consoleRig?.tick(win.performance?.now?.()??0,{actuate:false,owned:ownsOwl(),theme:adapter?.theme||'natural'});
        for (const packet of packets) packet.dot.setAttribute('opacity', '0');
        for(const card of cardNodes.values())card.removeAttribute('data-signal');signals.clear();
        owl.style.setProperty?.('--vfh-hop','0px');if(ownsOwl())owl.draw?.((win.performance?.now?.() ?? 0) / 1000, 1, false);
        applyAtomRotors(true);
      }
    }
    function update(next, settings = {}) {
      if (destroyed) return;
      currentData = next;connected=!!next;if(!next)baseline=false;
      language = settings.language === 'en' ? 'en' : settings.language === 'ru' ? 'ru' : language;
      if (typeof settings.active === 'boolean') active = settings.active;
      const derived = derive(currentData, {language}), now = win.performance?.now?.() ?? 0;
      let fresh = false;const incoming=new Map();
      const nextQuestions=new Set(derived.decisions.filter(d=>!d.answered).map(d=>d.id));
      for(const d of derived.decisions)if(!d.answered&&baseline&&!questionSeen.has(d.id))incoming.set(d.displaySourceId,'question');
      questionSeen.clear();for(const id of nextQuestions)questionSeen.add(id);
      const working=list(next?.lanes).filter(l=>l.state==='working');
      if(baseline)for(const lane of working)if(!workingSeen.has(String(lane.n))){const id=providerId(lane.vendor,lane.model);if(!incoming.has(id))incoming.set(id,'work');const project='project:'+text(lane.key,'unassigned');if(!incoming.has(project))incoming.set(project,'work');}
      workingSeen.clear();for(const lane of working)workingSeen.add(String(lane.n));
      for (const key of derived.answerKeys) {
        if (baseline && !answersSeen.has(key)) { freshAnswers.set(key, now); fresh = true;const answered=derived.decisions.find(d=>d.answerKey===key);incoming.set(answered?.displaySourceId,'answer'); }
        answersSeen.add(key);
      }
      while (answersSeen.size > 512) answersSeen.delete(answersSeen.values().next().value);
      if (next && typeof next === 'object') baseline = true;
      for (const [key, at] of freshAnswers) if (now - at > 2200) freshAnswers.delete(key);
      if (!active) {
        sync();
        return;
      }
      render();
      for(const [id,kind]of incoming)react(id,kind);
      if (fresh && canAnimate()&&ownsOwl()) owl.setEmotion?.('happy');
    }

    function ownsOwl(){return !sharedOwl||owner==='home';}
    function highlight(){const id=(focusTarget||hoverTarget||reaction)?.id;for(const [key,path]of routeNodes)path.setAttribute('class',path.getAttribute('data-base-class')+(key===id?' vfh-route--focus':''));for(const [key,card]of cardNodes)card.setAttribute('data-focused',String(key===id));}
    function visitTarget(heroId,targetId,action='inspect',force=false){
      if(!boats||!canAnimate())return false;const ship=stage.querySelector?.('.vfh-map-ship[data-pilot-id="'+heroId+'"]'),target=cardNodes.get(targetId),a=ship?.getBoundingClientRect(),b=target?.getBoundingClientRect();if(!a?.width||!b?.width)return false;
      const box=routes.getBoundingClientRect(),w=mobile?600:1000,h=mobile?1000:590,point=(x,y)=>({x:(x-box.left)*w/box.width,y:(y-box.top)*h/box.height}),orb=stage.querySelector?.('[data-owl-sphere]')?.getBoundingClientRect(),well=orb?{...point(orb.left+orb.width/2,orb.top+orb.height/2),rx:(orb.width*.21+a.width*.55)*w/box.width,ry:(orb.height*.21+a.height*.6)*h/box.height}:null,path=doc.createElementNS('http://www.w3.org/2000/svg','path');path.setAttribute('d',globalThis.VabesRouteGeometry?.path([point(a.left+a.width/2,a.top+a.height/2),point(b.left+b.width/2,b.top+b.height/2)],{well})||'');path.setAttribute('fill','none');path.setAttribute('stroke','none');routes.append(path);const length=path.getTotalLength?.()||0,samples=Array.from({length:41},(_,i)=>{const p=length?path.getPointAtLength(length*i/40):{x:0,y:0};return {x:box.left+p.x*box.width/w,y:box.top+p.y*box.height/h};});path.remove();if(!length)return false;
      return boats.visit({heroId,sourceId:targetId,action,force,sample:t=>{const v=Math.max(0,Math.min(1,t))*40,i=Math.min(39,Math.floor(v)),f=v-i;return {x:samples[i].x+(samples[i+1].x-samples[i].x)*f,y:samples[i].y+(samples[i+1].y-samples[i].y)*f};}});
    }
    const requestedVisit=e=>visitTarget(e.detail?.heroId,e.detail?.targetId,e.detail?.action||'inspect',true);doc.addEventListener('vabes-home-agent-visit',requestedVisit);
    function dispatchPacket(node,kind,now,notice=null){
      if(!node)return;
      if(globalThis.VabesHomeLayout?.connected(node.id)===false)return;
      const base=connections.get(node?.id);if(!base||base.path.style.display==='none'||globalThis.VabesHomeConnections?.isDisconnected?.(node.id)||!canAnimate())return;
      base.energyUntil=now+1800;galaxy?.pulse(kind);if(['work','question','answer'].includes(kind)&&base.roleHeroes?.[0])visitTarget(base.roleHeroes[0],node.id,'inspect');
      const reverse=kind!=='answer';base.incoming=reverse;const departure=reverse?now+180:consoleRig?.press(base.side,kind,now)??now+180;
      const dot=svg('circle',{r:kind==='activity'?2.8:3.5,'data-channel':base.colorSide||base.side,class:'vfh-packet'+(kind==='answer'?' vfh-packet--answer':kind==='question'?' vfh-packet--question':kind==='activity'?' vfh-packet--activity':''),opacity:0},routes);
      assistants?.notify({kind,side:base.side,at:departure,targetId:node.id,route:t=>{const u=reverse?1-t:t,v=1-u,box=routes.getBoundingClientRect(),scene=stage.getBoundingClientRect(),w=mobile?600:1000,h=mobile?1000:590;const x=v*v*v*base.start.x+3*v*v*u*base.mid+3*v*u*u*base.mid+u*u*u*base.end.x,y=v*v*v*base.start.y+3*v*v*u*base.start.y+3*v*u*u*base.end.y+u*u*u*base.end.y;return{x:box.left-scene.left+x*box.width/w,y:box.top-scene.top+y*box.height/h};}});
      const detail=notice||(kind==='question'?view.decisions.filter(d=>!d.answered&&(d.displaySourceId===node.id||d.sourceId===node.id)).at(-1):null);const event={id:(detail?.id||node.id+'|'+kind+'|'+now),name:node.name,summary:detail?.what||(kind==='answer'?'Записан ответ владельца':kind==='work'?'Исполнитель начал работу':'Обновление рабочего потока'),side:base.side,slot:base.slot,enteredSphere:base.directSphere===true,provider:node.provider,iconMarkup:node.kind==='provider'&&!node.aggregate?(globalThis.VabesProviderLogos?.markup(node.provider)||globalThis.VabesProjectIcons?.svg('code')||''):(globalThis.VabesProjectIcons?.svg(globalThis.VabesProjectIcons?.valid(node.icon)?node.icon:globalThis.VabesProjectIcons?.suggest(node.name)||'app')||'')};const activity=globalThis.VabesActivity?.derive?.({lanes:(currentData?.lanes||[]).filter(l=>node.laneNumbers?.includes(l.n)||node.kind==='project'&&l.key===node.key),decisions:kind==='question'&&detail?[detail]:[],attentionPolicy:currentData?.attentionPolicy});event.activityId=activity?.id||null;packets.push({...base,dot,kind,began:now,departure,reverse,event});if(packets.length>16){packets.shift().dot.remove();}
      if(reverse)signal(node.id,'send',now);
    }
    function react(id,kind){
      const node=view.nodes.find(n=>n.id===id)||view.nodes.find(n=>n.aggregate&&n.kind===(id?.startsWith('provider:')?'provider':'project'));
      const items=node?.kind==='project'?view.left:view.right,index=items.indexOf(node),p=node?point(index,items.length,node.kind==='project'?'left':'right'):null;
      reaction={id:node?.id||null,kind,at:win.performance?.now?.()??0,x:p?(p.x-(mobile?300:500))/(mobile?300:500):0,y:p?(p.y-(mobile?420:245))/(mobile?500:295):0};
      root.setAttribute('data-reaction',kind);if(node)root.setAttribute('data-reaction-source',node.id);
      if(canAnimate()&&ownsOwl())hopAt=consoleRig?-Infinity:reaction.at+(['question','work'].includes(kind)?1630:0);
      if(['question','work','answer'].includes(kind))dispatchPacket(node,kind,reaction.at);
      highlight();
    }
    const interact=()=>{if(active&&ownsOwl()){react(null,'greeting');owl.pointer&&(owl.pointer.x=0);}};
    const presentationChanged=event=>{owner=event.detail?.owner||'home';figure.setAttribute('data-owner',owner);away.textContent=owner==='native'?tr(language,'Герой на рабочем столе','Hero on your desktop'):owner==='hidden'?tr(language,'Герой скрыт','Hero is hidden'):owner==='unknown'?tr(language,'Уточняю состояние виджета…','Checking widget state…'):'';sync();};
    figure.addEventListener('pointerenter',()=>{if(!consoleRig&&canAnimate()&&ownsOwl())hopAt=win.performance?.now?.()??0;});
    const offline=()=>{connected=false;baseline=false;reaction=null;hopAt=-Infinity;root.removeAttribute('data-reaction');root.removeAttribute('data-reaction-source');sceneState.textContent=tr(language,'НЕТ СВЯЗИ С ПУЛЬТОМ','DASHBOARD DISCONNECTED');highlight();sync();};
    function homeNotice(e){if(!active||!canAnimate())return;const detail=e.detail||{},lane=list(currentData?.lanes).find(l=>detail.n!=null&&String(l.n)===String(detail.n)),id=lane?providerId(lane.vendor,lane.model):detail.key?'project:'+detail.key:null,node=view.nodes.find(n=>n.id===id);const now=win.performance?.now?.()??0;if(node)dispatchPacket(node,'notice',now,detail);else galaxy?.receive({id:detail.id,name:tr(language,'Система','System'),summary:detail.what,side:'left',slot:1,iconMarkup:globalThis.VabesProjectIcons?.svg('app')||''},now);}
    doc.addEventListener('vabes-home-notice',homeNotice);const connectionChanged=e=>{layoutRoutes();const node=view.nodes.find(n=>n.id===e.detail?.sourceId);if(node&&active)dispatchPacket(node,'connection',win.performance?.now?.()??0,{id:'connection:'+e.detail.sourceId+':'+Date.now(),what:tr(language,'Подключение обновлено','Connection updated')});};doc.addEventListener('vabes-home-connection',connectionChanged);const routingChanged=e=>{if(e.detail?.sourceId)globalThis.VabesHomeConnections?.clear(e.detail.sourceId);layoutRoutes();};doc.addEventListener('vabes-home-routing',routingChanged);
    const HOME_MAP_ZOOM_LAYOUT_EVENT = 'vabes:home-map-zoom';
    const onMapZoom = () => layoutRoutes();
    viewport.addEventListener(HOME_MAP_ZOOM_LAYOUT_EVENT, onMapZoom);
    doc.addEventListener('vabes-data-offline',offline);
    doc.addEventListener('vabes-owl-interact',interact);
    doc.addEventListener('vabes-owl-presentation',presentationChanged);

    const visible = () => sync();
    const themeChanged=()=>{labelCompanion();const adapter=getMotion();consoleRig?.reset();consoleRig?.tick(win.performance?.now?.()??0,{actuate:false,owned:ownsOwl(),theme:adapter?.theme||'natural'});sceneKey='';renderScene();layoutRoutes();sync();};
    doc.addEventListener('vabes-mascot-theme',themeChanged);
    const motionChanged = event => { motion = event.detail?.motion !== false; sync(); };
    const behaviorChanged = event => { behavior = event.detail?.behavior || 'balanced'; sync(); };
    const pointer = event => {
      if (!canAnimate() || !ownsOwl() || !owl.pointer || focusTarget || hoverTarget || reaction) return;
      const r = owl.getBoundingClientRect();
      owl.pointer.x = Math.max(-1, Math.min(1, (event.clientX - r.left - r.width/2) / Math.max(80,r.width*.65)));
      owl.pointer.y = Math.max(-1, Math.min(1, (event.clientY - r.top - r.height*.4) / Math.max(80,r.height*.6)));
    };
    doc.addEventListener('visibilitychange', visible);
    doc.addEventListener('vabes-owl-motion', motionChanged);
    doc.addEventListener('vabes-owl-behavior', behaviorChanged);
    doc.addEventListener('pointermove', pointer, {passive:true});
    media?.addEventListener?.('change', visible);
    const resize = () => {
      const next = (host.getBoundingClientRect?.().width || host.clientWidth || 1000) < 650;
      const cardHeight=nodes.querySelector?.('.vfh-node')?.getBoundingClientRect().height||80;
      const nextTight = !next && (stage.getBoundingClientRect?.().height || 590) < Math.max(440,(cardHeight+10)*590*4/365);
      if (next !== mobile || nextTight !== tight) { mobile = next; tight = nextTight; mountFourPerches(); render(); }
      layoutRoutes();
    };
    const observer = win.ResizeObserver ? new win.ResizeObserver(resize) : null;
    observer?.observe(host);
    observer?.observe(stage);
    const intersection = win.IntersectionObserver ? new win.IntersectionObserver(entries => { inView = entries[0]?.isIntersecting !== false; sync(); }) : null;
    intersection?.observe(host);
    mobile = (host.getBoundingClientRect?.().width || host.clientWidth || 1000) < 650;
    mountFourPerches();
    if(sharedOwl)globalThis.VabesDashboard?.setHome(figure);
    update(data, {language, active});
    doc.fonts?.ready?.then(()=>layoutRoutes());
    return {update, destroy() {
      if (destroyed) return;
      destroyed = true;
      if (frame) win.cancelAnimationFrame(frame);
      frame = 0;
      doc.removeEventListener('vabes-home-main-ship-hide',hideMainShip);doc.removeEventListener('vabes-home-main-ship-show',showMainShip);doc.removeEventListener('vabes-home-fleet-ready',onFleetReady);doc.removeEventListener('vabes-home-fleet-ready',showFleetCrew);viewport.removeEventListener(HOME_MAP_ZOOM_LAYOUT_EVENT,onMapZoom);motionAdapter?.setConsolePress({amount:0});linkAnim?.destroy();boats?.destroy();reserves?.destroy();fleet?.destroy();galaxy?.destroy();pool?.destroy();editor?.destroy();assistants?.destroy();consoleRig?.destroy();linesStyle.remove();
      doc.removeEventListener('vabes-home-agent-visit',requestedVisit);doc.removeEventListener('vabes-home-connection',connectionChanged);doc.removeEventListener('vabes-home-routing',routingChanged);doc.removeEventListener('vabes-home-notice',homeNotice);doc.removeEventListener('vabes-mascot-theme',themeChanged);
      observer?.disconnect();
      intersection?.disconnect();
      doc.removeEventListener('visibilitychange', visible);
      doc.removeEventListener('vabes-owl-motion', motionChanged);
      doc.removeEventListener('vabes-owl-behavior', behaviorChanged);
      doc.removeEventListener('pointermove', pointer);
      media?.removeEventListener?.('change', visible);
      doc.removeEventListener('vabes-data-offline',offline);doc.removeEventListener('vabes-owl-interact',interact);doc.removeEventListener('vabes-owl-presentation',presentationChanged);
      if(sharedOwl)globalThis.VabesDashboard?.setHome(null);
      root.remove();
      if (!hadUserContent) host.removeAttribute('data-user-content');
    }};
  }
  globalThis.VabesFlowHome = Object.freeze({derive, mount});
})();
