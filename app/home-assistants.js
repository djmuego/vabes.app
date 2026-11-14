/* Connected Home family: one chosen lead and seven subagents share the host frame clock. */
(() => {
  'use strict';
  if(globalThis.VabesHomeAssistants)return;
  const VISIBILITY_STORAGE='vabes.home.assistants.visible.v1';
  // Normalized stage anchors for the three reserve helpers ("nursery" row), kept off the ship hull and architect sphere.
  const RESERVE_ANCHORS=Object.freeze({'06-sofa':{x:.34,y:.92},'07-pip':{x:.14,y:.875},'08-patch':{x:.86,y:.875}});
  const RESERVE_ANCHORS_MOBILE=Object.freeze({'06-sofa':{x:.36,y:.93},'07-pip':{x:.12,y:.86},'08-patch':{x:.88,y:.86}});
  const HOME_ASSISTANT_EXCLUDE=new Set(['09-adam']);
  const HOME_STAGE_RESERVE=new Set(['06-sofa','07-pip','08-patch']);
  function homeStageGroup(hero){
    if(!hero||HOME_ASSISTANT_EXCLUDE.has(hero.id))return null;
    if(HOME_STAGE_RESERVE.has(hero.id))return 'reserve';
    return hero.group==='main'?'main':'reserve';
  }
  const styles=new WeakMap(),clamp=(value,min,max)=>Math.max(min,Math.min(max,Number(value)||0));
  const ease=value=>{value=clamp(value,0,1);return value*value*(3-2*value);};
  const validPoint=point=>point&&Number.isFinite(point.x)&&Number.isFinite(point.y);
  const intersects=(a,b,pad=0)=>a.left<b.left+b.width+pad&&a.left+a.width>b.left-pad&&a.top<b.top+b.height+pad&&a.top+a.height>b.top-pad;
  function buildRoster(characters,mainId){
    const remaining=characters.filter(hero=>hero.id!==mainId&&homeStageGroup(hero)).sort((a,b)=>(a.rank??99)-(b.rank??99)||a.id.localeCompare(b.id));
    const medium=remaining.filter(hero=>homeStageGroup(hero)==='main'),children=remaining.filter(hero=>homeStageGroup(hero)==='reserve'),used=new Set(),slots=[{rank:2,side:'right',slot:0},{rank:3,side:'left',slot:0},{rank:4,side:'left',slot:1},{rank:5,side:'right',slot:1}],result=[];
    for(const place of slots){const hero=medium.find(hero=>hero.rank===place.rank);if(hero){used.add(hero.id);result.push({...place,hero,kind:'medium'});}else result.push({...place,hero:null,kind:'medium'});}
    for(const item of result)if(!item.hero){const hero=medium.find(hero=>!used.has(hero.id));if(hero){item.hero=hero;used.add(hero.id);}}
    for(const hero of medium)if(!used.has(hero.id))result.push({side:'center',slot:2,kind:'medium',hero});
    children.forEach((hero,index)=>result.push({hero,kind:'reserve',slot:2,side:children.length===3?(index===0?'center':index===1?'left':'right'):(index===0?'left':'right'),childIndex:index,childCount:children.length,youngest:hero.seniority==='youngest'||hero.rank===7}));
    return result.filter(item=>item.hero).map((item,index)=>({...item,index}));
  }
  function officeMetrics({width=0,figure=null,mediumCount=4}={}){
    const phone=width<650,wide=width>=1100,extra=mediumCount>4,avatar=figure?.width||Math.min(250,width*.32),consoleWidth=avatar*1.445;
    const desired=phone?clamp(width*.40,100,144):clamp(width*.235,140,184),size=phone?Math.min(desired,(width-68)/2):Math.min(desired,Math.max(100,(width-consoleWidth-48)/2));
    const nurseryY=extra?(phone?720:680):(phone?580:520),cardsTop=wide?340:nurseryY+95,providerTop=phone?cardsTop+220:cardsTop;
    const upperY=phone?280:228,lowerY=phone?upperY+Math.round(size)+48:upperY+Math.round(size*1.12)+40;
    return {phone,wide,extra,size,mainTop:phone?145:165,upperY,lowerY,extraY:phone?500:398,nurseryY,cardsTop,providerTop,height:wide?(extra?900:740):phone?providerTop+210:cardsTop+320,consoleWidth};
  }
  function layoutPositions({width=0,height=0,figure=null,agents=null}={}){
    width=Math.max(0,Number(width)||0);height=Math.max(0,Number(height)||0);
    const roster=agents||[{side:'right',slot:0,kind:'medium'},{side:'left',slot:0,kind:'medium'},{side:'left',slot:1,kind:'medium'},{side:'right',slot:1,kind:'medium'},...['center','left','right'].map((side,index)=>({side,slot:2,kind:'reserve',childIndex:index,childCount:3,youngest:index>0}))],m=officeMetrics({width,figure,mediumCount:roster.filter(h=>h.kind==='medium').length}),center=width/2;
    return roster.map((item,index)=>{
      const reserve=item.kind==='reserve',rank=item.hero?.rank??99;
      let size=reserve?(item.youngest?42:46):m.size;
      if(!reserve){if(rank===2||rank===3)size=Math.round(m.size*1.12);else if(rank===4||rank===5)size=Math.round(m.size*.88);const maxHalf=(width-16)/2;size=Math.min(size,Math.max(88,maxHalf-4));}
      const labelHeight=reserve||m.phone?14:24;
      const anchor=reserve&&item.hero?.id?(m.phone?RESERVE_ANCHORS_MOBILE:RESERVE_ANCHORS)[item.hero.id]:null;
      let offset=reserve&&!anchor?(m.extra?Math.max(72,m.size*.58):62):item.slot===0?(m.phone?size/2+10:m.consoleWidth/2+size/2+8):(m.phone?size/2+12:m.consoleWidth/2+size/2+14);
      if(!reserve&&(item.side==='left'||item.side==='right'))offset=Math.min(offset,Math.max(0,width/2-8-size/2));
      let x=anchor?width*anchor.x:center+(item.side==='left'?-offset:item.side==='right'?offset:0),y=anchor?height*anchor.y:reserve?m.nurseryY+(item.childIndex||0)*Math.max(38,size*.72):item.side==='center'?m.extraY:item.slot===0?m.upperY:m.lowerY;
      return {index,side:item.side,slot:item.slot,kind:item.kind,childIndex:item.childIndex,childCount:item.childCount,youngest:item.youngest,x,y,size,height:size+labelHeight,labelHeight,available:width>0&&height>0};
    });
  }
  function install(doc){
    let entry=styles.get(doc);if(entry){entry.count++;return entry;}
    const node=doc.createElement('style');node.id='vabes-home-assistants-style';node.textContent=`
    .vfh-assistants{position:absolute;inset:0;z-index:3;pointer-events:none;overflow:hidden;border-radius:inherit}
    .vfh-assistants:has(.vfh-helper[data-seated=true]){z-index:3}
    .vfh-subagent-links{position:absolute;inset:0;width:100%;height:100%;overflow:visible;pointer-events:none;z-index:0}
    .vfh-subagent-wire{fill:none;stroke:#52b8ff;stroke-opacity:.45;stroke-width:1.1;vector-effect:non-scaling-stroke}
    .vfh-subagent-peer{fill:none;stroke:#9cc4c4;stroke-opacity:.18;stroke-width:.9;vector-effect:non-scaling-stroke}
    .vfh-subagent-signal{fill:#d7e7d7;filter:drop-shadow(0 0 3px #b6dacf);opacity:0}
    .vfh-helper{position:absolute;left:0;top:0;width:var(--helper-size,112px);height:calc(var(--helper-size,112px) + var(--helper-label-height,28px));transform:translate(-50%,-50%);transform-origin:50% 55%;filter:drop-shadow(0 5px 5px #0003);pointer-events:none;z-index:1}
    .vfh-helper[hidden]{display:none!important}.vfh-helper[data-helper-kind=reserve][data-connected=false]{opacity:.88!important}.vfh-helper>svg{display:block;width:100%;height:var(--helper-size,112px);overflow:visible}
    .vfh-helper[data-helper-kind=medium]:before{content:'';position:absolute;left:9%;right:9%;top:calc(var(--helper-size)*.84);height:13px;border-radius:50%;border:1px solid #9e957b60;background:linear-gradient(#44473a,#232921);box-shadow:0 4px 8px #0004;z-index:-1}.vfh-helper[data-seated=true]:before{display:none}.vfh-helper[data-seated=true] .vfh-helper-name,.vfh-helper[data-seated=true] .vfh-helper-role{visibility:hidden}.vfh-helper-name{display:block;font:500 10px/1.35 Inter,'Segoe UI',sans-serif;text-align:center;color:#e3ddce;white-space:nowrap}
    .vfh-helper-role{display:block;font:8px/1.4 Inter,'Segoe UI',sans-serif;text-align:center;color:#aaa99b;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
    .vfh-helper-eject{position:absolute;top:-4px;right:-4px;z-index:4;width:22px;height:22px;border-radius:50%;border:1px solid #c9b27a88;background:#1c211bcc;color:#f0e2c4;font:700 14px/1 Inter,sans-serif;cursor:pointer;padding:0}
    .vfh-helper-eject:hover{background:#3a3220;border-color:#f0d397}
    .vfh-helper[data-skin-template=natural]{filter:drop-shadow(0 0 8px #f2e6c866)}
    .vfh-helper[data-skin-template=robot]{filter:drop-shadow(0 0 8px #80d7e488)}
    .vfh-helper[data-skin-template=holo]{filter:drop-shadow(0 0 10px #aeacf188)}
    .vfh-helper[data-skin-template=warm]{filter:drop-shadow(0 0 8px #d7916188)}
    .vfh-helper[data-skin-template=cool]{filter:drop-shadow(0 0 8px #8ea9e688)}
    .vfh-helper[data-skin-template=soft]{filter:drop-shadow(0 0 8px #aa8d7688)}
    .vfh-helper[data-skin-template=mint]{filter:drop-shadow(0 0 8px #9edbc788)}
    .vfh-helper[data-skin-template=violet]{filter:drop-shadow(0 0 8px #b9a2e488)}
    .vfh-helper[data-link-lit=true]::after{content:'';position:absolute;top:2px;left:50%;transform:translateX(-50%);width:9px;height:9px;border-radius:50%;background:var(--vfh-link-color,#6dffa8);box-shadow:0 0 10px var(--vfh-link-color,#6dffa8);animation:vfh-link-lamp 2.4s ease-in-out infinite}
    @keyframes vfh-link-lamp{0%,100%{opacity:.55;transform:translateX(-50%) scale(.85)}50%{opacity:1;transform:translateX(-50%) scale(1.05)}}
    .vfh-map-ship[data-link-lit=true]::after{content:'';position:absolute;top:-6px;right:8px;width:10px;height:10px;border-radius:50%;background:var(--vfh-link-color,#6dffa8);box-shadow:0 0 12px var(--vfh-link-color,#6dffa8);animation:vfh-link-lamp 2.4s ease-in-out infinite}
    .vfh-map-ship[data-ship-template=01-classic]{outline-color:#c9a65355}
    .vfh-map-ship[data-ship-template=02-sealed]{outline-color:#7ecbff55}
    .vfh-map-ship[data-ship-template=03-compact]{outline-color:#9edbc755}
    .vfh-map-ship[data-ship-template=04-honeycomb]{outline-color:#ffd24a55}
    .vfh-map-ship[data-ship-template=05-flagship]{outline-color:#ff6b5c55}
    .vfh-root[data-mobile=true] .vfh-helper-role,.vfh-helper[data-helper-kind=reserve] .vfh-helper-role{display:none}.vfh-helper[data-helper-kind=reserve] .vfh-helper-name{font-size:9px}.vfh-assistants[data-owned=false]{opacity:.45}
    `;doc.head.appendChild(node);entry={node,count:1};styles.set(doc,entry);return entry;
  }
  function mount(stage,{figure=null,owl=null,consoleRig=null}={}){
    if(!stage?.ownerDocument)return null;
    const doc=stage.ownerDocument,entry=install(doc),root=doc.createElement('div');root.className='vfh-assistants';root.setAttribute('data-home-assistants','family');root.setAttribute('data-home-subagents','seven');stage.appendChild(root);
    const helpers=Array.from({length:7},(_,index)=>{
      const node=doc.createElement('span');node.className='vfh-helper';node.setAttribute('data-helper-index',String(index));node.setAttribute('role','img');node.hidden=true;root.appendChild(node);
      return {node,index,side:'center',slot:2,kind:'reserve',heroId:null,home:null,flight:null};
    });
    let destroyed=false,artKey='',geometry=null,lastNow=null,serial=0,visible=true,presence=null,sceneTime=0;
    function svg(tag,attrs,parent=linkLayer){const node=doc.createElementNS?doc.createElementNS('http://www.w3.org/2000/svg',tag):doc.createElement(tag);for(const [key,value]of Object.entries(attrs||{}))node.setAttribute(key,String(value));parent?.appendChild(node);return node;}
    const linkLayer=svg('svg',{'class':'vfh-subagent-links','aria-hidden':'true','preserveAspectRatio':'none'},root);
    const links=helpers.map(helper=>({helper,path:svg('path',{'class':'vfh-subagent-wire','data-subagent-link':helper.index}),dot:svg('circle',{'class':'vfh-subagent-signal',r:2.2,'data-subagent-signal':'decorative'})}));
    const peers=[0,1].map(slot=>({slot,path:svg('path',{'class':'vfh-subagent-peer','data-subagent-peer':slot}),dot:svg('circle',{'class':'vfh-subagent-signal',r:3.8,fill:'#ece4cc',stroke:'#b4a17e','stroke-width':'.7','data-office-prop':'paper-ball','data-subagent-play':'decorative'})}));
    try{const saved=(doc.defaultView?.localStorage||globalThis.localStorage)?.getItem(VISIBILITY_STORAGE);if(saved==='true'||saved==='false')visible=saved==='true';}catch{}
    const usedEvents=new Set();
    function state(){root.setAttribute('data-visible',String(visible));root.setAttribute('data-state',presence?(visible?'arriving':'leaving'):(visible?'visible':'hidden'));root.setAttribute('aria-hidden',String(!visible));}
    function mainCharacterId(){
      const art=globalThis.VabesTeamArt,selected=globalThis.VabesMascotPreferences?.read?.().profile?.heroId,legacy=globalThis.VabesMascotThemes?.theme||owl?.getAttribute?.('data-mascot-theme')||'natural';
      // White/natural lead stays top of hierarchy unless the owner explicitly picked another hero.
      if(art?.characters?.some(hero=>hero.id===selected))return selected;
      if(legacy==='robot')return '03-ada';
      if(['hologram','hologram-classic'].includes(legacy))return '05-evi';
      return art?.characters?.find(hero=>hero.rank===1)?.id||'01-vabes';
    }
    function skinTemplate(hero){
      if(hero?.sourceAppearanceId==='natural'||hero?.id==='01-vabes')return 'natural';
      if(hero?.sourceAppearanceId==='robot'||hero?.id==='03-ada')return 'robot';
      if(String(hero?.sourceAppearanceId||'').includes('hologram')||hero?.id==='05-evi')return 'holo';
      return ({'02-bid':'warm','04-ori':'cool','06-sofa':'soft','07-pip':'mint','08-patch':'violet'})[hero?.id]||'classic';
    }
    function ejectToMenu(helper){
      const id=helper?.heroId;if(!id)return false;
      const layout=globalThis.VabesHomeLayout,hero='hero:'+id;
      const cleared=globalThis.VabesShipModel?.clearHero?.(layout?.fleet,hero)||layout?.fleet;
      layout?.changeFleet?.(cleared,{[hero]:{...layout.get(hero),inSphere:true,connected:false,x:.5,y:.42}});
      globalThis.VabesAgentSettings?.open?.(id,{resizable:true});
      globalThis.document?.dispatchEvent?.(new CustomEvent('vabes-home-agent-eject',{detail:{heroId:id}}));
      return true;
    }
    function ensureArt(){
      const art=globalThis.VabesTeamArt;if(!art?.characters||!art.svg)return false;
      const main=mainCharacterId();
      const roster=buildRoster(art.characters,main),key=main+'|'+roster.map(item=>item.hero.id).join('|');
      if(roster.length!==7)return false;const changed=key!==artKey;artKey=key;root.setAttribute('data-main-character',main);root.setAttribute('data-medium-count',String(roster.filter(item=>item.kind==='medium').length));root.setAttribute('data-reserve-count',String(roster.filter(item=>item.kind==='reserve').length));
      for(let i=0;i<helpers.length;i++){
        const helper=helpers[i],item=roster[i],hero=item.hero;Object.assign(helper,item,{heroId:hero.id});helper.node.setAttribute('data-helper-side',helper.side);helper.node.setAttribute('data-helper-slot',String(helper.slot));helper.node.setAttribute('data-helper-kind',helper.kind);helper.node.setAttribute('data-hierarchy-rank',String(hero.rank||''));
        if(changed){const markup=art.svg(hero.id,'home-helper-'+(++serial));helper.node.innerHTML=markup||'';globalThis.VabesHandRig?.install(helper.node.querySelector('svg'),{natural:hero.sourceAppearanceId==='natural',color:hero.color});helper.node.setAttribute('data-helper-id',hero.id);helper.label=doc.createElement('span');helper.label.className='vfh-helper-name';helper.role=doc.createElement('span');helper.role.className='vfh-helper-role';const eject=doc.createElement('button');eject.type='button';eject.className='vfh-helper-eject';eject.textContent='×';eject.title='В меню';eject.setAttribute('aria-label','Убрать агента в меню');eject.dataset.helperEject=hero.id;eject.onclick=event=>{event.preventDefault();event.stopPropagation();ejectToMenu(helper);};helper.node.appendChild(eject);helper.node.appendChild(helper.label);helper.node.appendChild(helper.role);helper.parts={};for(const part of helper.node.querySelectorAll?.('[data-part]')||[]){const key=part.getAttribute('data-part');helper.parts[key]={node:part,base:part.getAttribute('transform')||''};}}
        helper.node.dataset.skinTemplate=skinTemplate(hero);helper.node.dataset.skeletonReady='1';
        const name=doc.documentElement?.lang==='en'?hero.nameEn:hero.nameRu;helper.node.setAttribute('aria-label',name);helper.node.title=name;helper.label.textContent=globalThis.VabesAgentSettings?.read(helper.heroId)?.name||name;helper.role.textContent=(doc.documentElement?.lang==='en'?hero.roleEn:hero.roleRu)||'';
        const svg=helper.node.querySelector?.('svg');if(svg){globalThis.VabesHandRig?.install(svg,{natural:hero.sourceAppearanceId==='natural',color:hero.color});svg.setAttribute('viewBox',hero.sourceAppearanceId==='natural'?'10 16 236 234':'38 14 244 282');svg.setAttribute('aria-hidden','true');svg.removeAttribute('role');svg.removeAttribute('aria-labelledby');}
      }
      return true;
    }
    function relative(node,area){
      const rect=node?.getBoundingClientRect?.();return rect?.width&&rect.height?{left:rect.left-area.left,top:rect.top-area.top,width:rect.width,height:rect.height}:null;
    }
    function inkBounds(area){
      try{
        const active=owl?.shadowRoot?.querySelector?.('svg.vmt-art')||owl?.svg;
        if(!active?.getBBox||!active?.getScreenCTM)return null;
        const pieces=[...active.querySelectorAll('[data-part="head"],[data-part="torso"],[data-part="wing-left"],[data-part="wing-right"],[data-part="feet-left"],[data-part="feet-right"],#head,#body,#left-wing,#right-wing')];
        return (pieces.length?pieces:[active]).map(piece=>{
          const box=piece.getBBox(),m=piece.getScreenCTM();if(!m||!box.width||!box.height)return null;
          const points=[[box.x,box.y],[box.x+box.width,box.y],[box.x,box.y+box.height],[box.x+box.width,box.y+box.height]].map(([x,y])=>({x:m.a*x+m.c*y+m.e-area.left,y:m.b*x+m.d*y+m.f-area.top}));
          const left=Math.min(...points.map(p=>p.x)),top=Math.min(...points.map(p=>p.y));return {left,top,width:Math.max(...points.map(p=>p.x))-left,height:Math.max(...points.map(p=>p.y))-top};
        }).filter(Boolean);
      }catch{return null;}
    }
    function layout(){
      if(destroyed)return [];
      const ready=ensureArt(),area=stage.getBoundingClientRect?.();if(!area?.width||!area.height)return [];
      const obstacles=[],focus=relative(figure||owl,area),ink=inkBounds(area);
      for(const node of stage.querySelectorAll?.('.vfh-node,.vfh-center>.vfh-figure,.vfh-name,.vfh-scene-caption,.vfh-side-label,.vfh-console')||[]){
        if(node.hidden||node.className==='vfh-console'&&consoleRig?.visible===false)continue;
        if(node===figure&&ink?.length){obstacles.push(...ink);continue;}const box=relative(node,area);if(box)obstacles.push(box);
      }
      geometry={width:area.width,height:area.height,obstacles,figure:focus,area,sources:{left:[],right:[],center:[]}};
      for(const side of ['left','right'])for(const slot of [0,1,2]){const port=consoleRig?.port?.(side,slot===0?0:slot===1?2:1);geometry.sources[side][slot]=port?{x:port.x-area.left,y:port.y-area.top}:{x:(focus?.left||area.width*.4)+(focus?.width||area.width*.2)*(side==='left'?.08:.92),y:(focus?.top||area.height*.3)+(focus?.height||area.height*.3)*.65};}
      const consoleBox=[...stage.querySelectorAll?.('.vfh-console')||[]].find(node=>!node.hidden),front=consoleBox&&consoleRig?.visible!==false?relative(consoleBox,area):null;for(const slot of [0,1,2])geometry.sources.center[slot]={x:front?front.left+front.width/2:(focus?.left||0)+(focus?.width||area.width)/2,y:front?front.top+front.height*.9:(focus?.top||0)+(focus?.height||area.height)*.8};
      const positions=layoutPositions({...geometry,agents:helpers});linkLayer.setAttribute('viewBox',`0 0 ${area.width} ${area.height}`);
      for(let i=0;i<helpers.length;i++){const helper=helpers[i];if(helper.kind==='reserve'&&geometry.width<650&&stage.dataset.fleetFormation==='tree')positions[i].y=730;helper.home=globalThis.VabesHomeLayout?.pose("hero:"+helper.heroId,{...positions[i],size:positions[i].size*.97},{width:area.width,height:area.height,leadSize:focus?.width||290,kind:helper.kind})||positions[i];const seated=!!globalThis.VabesHomeLayout?.seat?.('hero:'+helper.heroId);helper.node.dataset.seated=seated?'true':'false';if(helper.kind==='medium'&&globalThis.VabesShipModel?.findSeat(globalThis.VabesHomeLayout?.fleet,'hero:'+helper.heroId)?.slot==='pilot'){try{const leadHead=owl?.shadowRoot?.querySelector('svg.vmt-art [data-part=head],#head,[data-part=head]')?.getBoundingClientRect(),head=helper.parts?.head?.node,local=head?.getBBox?.(),view=helper.node.querySelector('svg')?.viewBox?.baseVal;if(leadHead?.width&&local?.width&&view?.width){const scale=globalThis.VabesHomeLayout?.get('hero:'+helper.heroId)?.scale||1,hierarchy=(helper.heroId==='05-evi'?1.22:helper.heroId==='04-ori'?1:.84),size=Math.min(leadHead.width*.93,leadHead.width*.72*scale)*hierarchy*.85*view.width/local.width,old=helper.home.size;helper.home.size=size;helper.home.height=size+helper.home.labelHeight;helper.home.y+=(old-size)*.33;}}catch{}}helper.node.hidden=inPool(helper)||!ready||!helper.home.available||!visible&&!presence;helper.node.style.setProperty('--helper-size',helper.home.size+'px');helper.node.style.setProperty('--helper-label-height',helper.home.labelHeight+'px');if(!helper.flight&&!presence){helper.node.style.opacity=visible?'1':'0';paint(helper,helper.home,0);}}
      root.setAttribute('data-layout-ready',String(ready&&positions.every(point=>point.available)));state();updateLinks(false);return positions;
    }
    function inPool(helper){const p=globalThis.VabesHomeLayout?.get('hero:'+helper.heroId);return p?.inSphere===true;}
    function paint(helper,point,bank,flying=!!helper.flight){
      const seated=!!globalThis.VabesHomeLayout?.seat?.('hero:'+helper.heroId);
      helper.node.dataset.seated=seated?'true':'false';
      if(inPool(helper)){helper.node.hidden=true;return;}
      if(seated){point=helper.home;bank=0;flying=false;helper.flight=null;}
      if(geometry&&globalThis.VabesHomeLayout?.connected('hero:'+helper.heroId)!==false&&globalThis.VabesHomeLayout?.get('hero:'+helper.heroId)?.x!==undefined&&!flying)point={...point,x:helper.home.x,y:helper.home.y};
      helper.node.setAttribute('data-connected',String(globalThis.VabesHomeLayout?.connected('hero:'+helper.heroId)!==false));
      helper.current={x:point.x,y:point.y};helper.node.style.left=point.x.toFixed(2)+'px';helper.node.style.top=point.y.toFixed(2)+'px';helper.node.style.transform=`translate(-50%,-50%) rotate(${bank.toFixed(2)}deg) translate(var(--vfh-ride-x,0px),var(--vfh-ride-y,0px)) rotate(var(--vfh-ride-bank,0deg))`;helper.node.setAttribute('data-flying',String(flying));
    }
    function body(helper){if(!helper?.home)return null;const point=helper.current||helper.home;return point?{x:point.x,y:point.y+helper.home.size*.08-helper.home.labelHeight/2,rx:helper.home.size*.35,ry:helper.home.size*.34}:null;}
    function edge(body,toward){const dx=toward.x-body.x,dy=toward.y-body.y,k=1/Math.sqrt(dx*dx/(body.rx*body.rx)+dy*dy/(body.ry*body.ry)||1);return{x:body.x+dx*k,y:body.y+dy*k};}
    function updateLinks(moving=true){
      if(!geometry)return;const ready=!!artKey&&helpers.every(helper=>helper.home?.available),opacity=ready?helpers.reduce((sum,h)=>sum+(h.node.hidden?0:clamp(h.node.style.opacity??1,0,1)),0)/helpers.length:0;
      linkLayer.style.opacity=String(opacity);root.setAttribute('data-connected-subagents',ready?String(helpers.length):'0');
      for(let i=0;i<links.length;i++){const entry=links[i],h=entry.helper,b=body(h),start=geometry.sources[h.side]?.[h.slot],linked=!inPool(h)&&globalThis.VabesHomeLayout?.connected('hero:'+h.heroId)!==false&&(h.kind!=='reserve'||!!globalThis.VabesHomeLayout?.seat?.('hero:'+h.heroId));const mesh=globalThis.VabesHomeConnections?.get?.('hero:'+h.heroId);const lit=linked&&!!mesh;entry.path.style.display=linked?'':'none';if(!linked){entry.dot.style.opacity='0';continue;}if(!b||!start)continue;const end=edge(b,start),sign=h.side==='left'?-1:h.side==='right'?1:0;entry.path.setAttribute('data-subagent-group',h.kind);
        const route={start,c1:{x:start.x+sign*20,y:start.y},c2:{x:end.x-sign*18,y:end.y},end};entry.path.setAttribute('d',`M ${start.x} ${start.y} C ${route.c1.x} ${route.c1.y} ${route.c2.x} ${route.c2.y} ${end.x} ${end.y}`);entry.path.setAttribute('data-subagent-id',h.heroId||'');entry.path.setAttribute('data-source-x',start.x.toFixed(2));entry.path.setAttribute('data-source-y',start.y.toFixed(2));entry.path.setAttribute('data-target-x',end.x.toFixed(2));entry.path.setAttribute('data-target-y',end.y.toFixed(2));
        const tone='#52b8ff';entry.path.setAttribute('stroke',tone);entry.dot.setAttribute('fill',tone);entry.dot.style.opacity=lit?'1':'0';h.node.dataset.linkLit=lit?'true':'false';if(lit)h.node.style.setProperty('--vfh-link-color',tone);
        const t=(sceneTime*.11+i*.23)%1,p=routePoint(route,t);entry.dot.style.opacity=moving&&!presence?String(.18+Math.sin(Math.PI*t)*.42):'0';if(p){entry.dot.setAttribute('cx',p.x);entry.dot.setAttribute('cy',p.y);}
      }
      const battle=sceneTime%20,playing=moving&&battle>=4&&battle<9;
      for(const entry of peers){const left=helpers.find(h=>h.side==='left'&&h.slot===entry.slot),right=helpers.find(h=>h.side==='right'&&h.slot===entry.slot),a=body(left),b=body(right);if(!a||!b)continue;
        const seated=globalThis.VabesHomeLayout?.seat?.('hero:'+left.heroId)||globalThis.VabesHomeLayout?.seat?.('hero:'+right.heroId);entry.path.style.display=seated?'none':'';if(seated){entry.dot.style.opacity='0';continue;}const start=edge(a,b),end=edge(b,a),curve=clamp((start.y+end.y)/2+(entry.slot?36:-36),24,geometry.height-35),route={start,c1:{x:start.x+(end.x-start.x)*.3,y:curve},c2:{x:start.x+(end.x-start.x)*.7,y:curve},end};
        entry.path.setAttribute('d',`M ${start.x} ${start.y} C ${route.c1.x} ${curve} ${route.c2.x} ${curve} ${end.x} ${end.y}`);const active=playing&&entry.slot===1,t=((battle-4)*.72)%1,p=routePoint(route,t<.5?t*2:2-t*2);entry.dot.style.opacity=active?'.7':'0';if(p){entry.dot.setAttribute('cx',p.x);entry.dot.setAttribute('cy',p.y);}
      }
    }
    function part(helper,name,transform){const p=helper.parts?.[name];if(p)p.node.setAttribute('transform',(p.base+' '+transform).trim());}
    function neutralActor(helper){for(const p of Object.values(helper.parts||{})){if(p.base)p.node.setAttribute('transform',p.base);else p.node.removeAttribute('transform');}}
    function actors(){
      const cycle=sceneTime%20,playing=cycle>=4&&cycle<9;root.setAttribute('data-play-state',playing?'sparring':cycle<3?'greeting':'idle');
      for(let i=0;i<helpers.length;i++){const helper=helpers[i];if(!helper.home?.available||helper.node.hidden)continue;const seated=!!globalThis.VabesHomeLayout?.seat?.('hero:'+helper.heroId),roaming=!seated&&globalThis.VabesHomeLayout?.connected('hero:'+helper.heroId)===false,sign=helper.side==='left'?1:-1,active=!seated&&!roaming&&playing&&helper.slot===1,phase=sceneTime*4+(helper.side==='left'?0:Math.PI)+i*.37,work=!roaming&&(seated||helper.slot===0)?Math.max(0,Math.sin(sceneTime*({'04-ori':1.25,'03-ada':3.2,'05-evi':1.65,'02-bid':1.9}[helper.heroId]||2.1)+i*1.3))**6:0,feint=active?Math.max(0,Math.sin(phase)):0;
        if(!helper.flight){const point=seated?{...helper.home}:({...helper.home,x:helper.home.x+(roaming?Math.sin(sceneTime*.45+i)*18:sign*feint*5),y:helper.home.y-(seated?0:Math.sin(sceneTime*1.4+i)*.7+work*1.8)-(active?Math.sin(phase*2)**2*2:0)});paint(helper,point,seated?0:(active?sign*feint*1.5:0));}
        helper.node.setAttribute('data-office-action',active?'teasing':helper.slot===0?(work>.1?'tapping':'watching'):helper.kind==='reserve'?'curious':'idle');const tilt=active?sign*(4+feint*3):cycle<3?sign*3:Math.sin(sceneTime*({'04-ori':.38,'03-ada':.75,'05-evi':.51,'02-bid':.29}[helper.heroId]||.7)+i)*({'04-ori':3.2,'03-ada':1.3,'05-evi':2.7,'02-bid':1.7}[helper.heroId]||2.4)+sign*work*3,natural=helper.hero?.sourceAppearanceId==='natural',head=natural?{x:128,y:150}:{x:160,y:158};part(helper,'head',`rotate(${tilt.toFixed(2)} ${head.x} ${head.y})`);
        const wings=helper.hero?.rig?.wingPivots||(natural?{left:{x:78,y:133},right:{x:178,y:133}}:{left:{x:119,y:170},right:{x:201,y:170}}),wing=active?feint*18:cycle<3?Math.sin(Math.PI*clamp(cycle/3,0,1))*6:work*8;
        for(const side of ['left','right']){const pivot=wings[side];part(helper,'wing-'+side,`rotate(${((side==='left'?-1:1)*wing).toFixed(2)} ${pivot.x} ${pivot.y})`);}
        const blink=(sceneTime+i*.73)%5.8,open=blink<.16?Math.max(.08,Math.abs(blink-.08)/.08):1;
        for(const side of ['left','right']){const eye=helper.hero?.rig?.eyes?.[side]||{x:side==='left'?111:209,y:119};part(helper,'eye-'+side,`translate(${eye.x} ${eye.y}) scale(1 ${open.toFixed(3)}) translate(${-eye.x} ${-eye.y})`);part(helper,'gaze-'+side,`translate(${(sign*(active?2.5:1)).toFixed(2)} 0)`);}
        const gesture=helper.node.dataset?.visitGesture;globalThis.VabesHandRig?.pose(helper.node.querySelector('svg'),{wingL:gesture==='whip'?-15:wing,wingR:gesture==='whip'?35+Math.sin(sceneTime*12)*28:gesture?-38:-wing,footL:roaming?Math.sin(sceneTime*5)*8:active?Math.sin(phase)*4:0,footR:roaming?-Math.sin(sceneTime*5)*8:active?-Math.sin(phase)*4:0},sceneTime,{moving:true});
      }
    }
    function routePoint(route,t){
      try{
        let point;if(typeof route==='function')point=route(t);else if(typeof route?.sample==='function')point=route.sample(t);
        else if(validPoint(route?.start)&&validPoint(route?.end)){
          const a=route.start,b=validPoint(route.c1)?route.c1:a,c=validPoint(route.c2)?route.c2:route.end,d=route.end,v=1-t;
          point={x:v*v*v*a.x+3*v*v*t*b.x+3*v*t*t*c.x+t*t*t*d.x,y:v*v*v*a.y+3*v*v*t*b.y+3*v*t*t*c.y+t*t*t*d.y};
        }
        return validPoint(point)?{x:point.x,y:point.y}:null;
      }catch{return null;}
    }
    function mix(a,b,t){return {x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t};}
    function nearby(helper){
      const home=helper.home,margin=home.size/2+6,marginY=(home.height||home.size)/2+6,sign=helper.side==='left'?-1:helper.side==='right'?1:0;
      const x=clamp(home.x+sign*32,margin,geometry.width-margin),rise=Math.abs(x-home.x)<18?38:26;
      return {x,y:clamp(home.y-rise,marginY,geometry.height-marginY)};
    }
    function settlePresence(){
      presence=null;
      for(const helper of helpers){helper.node.hidden=!visible||!artKey||!helper.home?.available;helper.node.style.opacity=visible?'1':'0';if(helper.home)paint(helper,helper.home,0,false);}
      state();updateLinks(false);
    }
    function setVisible(value){
      if(destroyed||typeof value!=='boolean')return {visible,persisted:false,error:destroyed?'disposed':'invalid-visibility'};
      if(value!==visible){
        const wasVisible=visible,previous=presence;visible=value;
        const from=helpers.map(helper=>({point:helper.current?{...helper.current}:helper.home,opacity:helper.node.hidden?0:clamp(helper.node.style.opacity??1,0,1)}));
        for(const helper of helpers){helper.flight=null;helper.node.removeAttribute('data-event-kind');helper.node.removeAttribute('data-target-id');}
        presence={elapsed:0,lastAt:lastNow,duration:visible?560:430,from};
        for(let i=0;i<helpers.length;i++){const helper=helpers[i];if(!helper.home?.available||!geometry)continue;helper.node.hidden=!artKey;const point=visible&&!wasVisible&&!previous?nearby(helper):from[i].point||helper.home;presence.from[i].point=point;helper.node.style.opacity=String(from[i].opacity);paint(helper,point,0,true);}
        if(doc.hidden)settlePresence();else state();
      }
      let persisted=true;try{const storage=doc.defaultView?.localStorage||globalThis.localStorage;if(!storage)throw new Error('Storage unavailable');storage.setItem(VISIBILITY_STORAGE,String(visible));}catch{persisted=false;}
      return {visible,persisted};
    }
    function notify({kind,side,at,route,targetId}={}){
      if(destroyed||!visible||presence||!['activity','question','answer','work','send','receive'].includes(kind))return false;
      if(!geometry||!artKey)layout();if(!routePoint(route,0)||!routePoint(route,1))return false;
      side=side==='right'?'right':'left';at=Number.isFinite(at)?at:lastNow||0;
      const eventKey=kind+'|'+side+'|'+String(targetId||'')+'|'+at;if(usedEvents.has(eventKey))return false;
      const candidates=helpers.filter(helper=>helper.side===side&&helper.home?.available&&!helper.flight&&globalThis.VabesHomeLayout?.connected('hero:'+helper.heroId)!==false&&!globalThis.VabesHomeLayout?.seat?.('hero:'+helper.heroId)),helper=candidates[serial++%Math.max(1,candidates.length)];if(!helper)return false;
      usedEvents.add(eventKey);if(usedEvents.size>32)usedEvents.delete(usedEvents.values().next().value);
      helper.flight={route,began:at,elapsed:0,lastAt:at,duration:2200,previous:{...helper.home}};helper.node.setAttribute('data-event-kind',kind);helper.node.setAttribute('data-target-id',String(targetId||''));return true;
    }
    function reset(){root.setAttribute('data-play-state','idle');for(const helper of helpers){globalThis.VabesCrewMotion?.reset(helper.node);neutralActor(helper);helper.flight=null;helper.node.removeAttribute('data-event-kind');helper.node.removeAttribute('data-target-id');}if(!presence)settlePresence();}
    function tick(now,{animate=true,owned=true}={}){
      if(destroyed)return;root.setAttribute('data-owned',String(owned));if(!artKey&&ensureArt())layout();
      now=Number.isFinite(now)?now:lastNow||0;const delta=lastNow===null?0:clamp(now-lastNow,0,80);lastNow=now;
      if(!animate||doc.hidden){reset();settlePresence();return;}
      if(!visible&&!presence){reset();updateLinks(false);return;}
      if(visible&&!presence)sceneTime+=delta/1000;
      if(presence){
        presence.elapsed+=presence.lastAt===null?0:clamp(now-presence.lastAt,0,80);presence.lastAt=now;let complete=true;
        for(let i=0;i<helpers.length;i++){
          const helper=helpers[i];if(!helper.home?.available||!geometry)continue;
          const delay=helper.slot*90,u=clamp((presence.elapsed-delay)/presence.duration,0,1),k=ease(u),from=presence.from[i],target=visible?helper.home:nearby(helper);
          const point=mix(from.point||helper.home,target,k);point.y-=Math.sin(Math.PI*u)*(visible?2:4);
          const margin=helper.home.size/2+6,marginY=(helper.home.height||helper.home.size)/2+6;point.x=clamp(point.x,margin,geometry.width-margin);point.y=clamp(point.y,marginY,geometry.height-marginY);
          helper.node.hidden=!artKey||!visible&&u>=1;helper.node.style.opacity=(from.opacity+((visible?1:0)-from.opacity)*k).toFixed(3);
          paint(helper,point,(helper.side==='left'?-1:1)*Math.sin(Math.PI*u)*4,u<1);if(u<1)complete=false;
        }
        if(complete)settlePresence();updateLinks(false);return;
      }
      for(const helper of helpers){
        const flight=helper.flight;if(!flight||!helper.home||!geometry)continue;
        if(now<flight.began)continue;flight.elapsed+=clamp(now-flight.lastAt,0,80);flight.lastAt=now;
        const u=clamp(flight.elapsed/flight.duration,0,1),start=routePoint(flight.route,0),end=routePoint(flight.route,1);let point;
        if(!start||!end||u>=1){helper.flight=null;paint(helper,helper.home,0);continue;}
        if(u<.23)point=mix(helper.home,start,ease(u/.23));else if(u<.68)point=routePoint(flight.route,ease((u-.23)/.45));else{const t=ease((u-.68)/.32);point=mix(end,helper.home,t);point.y-=Math.sin(Math.PI*t)*18;}
        if(!point){helper.flight=null;paint(helper,helper.home,0);continue;}
        const margin=helper.home.size/2+6,marginY=(helper.home.height||helper.home.size)/2+6;point.x=clamp(point.x,margin,geometry.width-margin);point.y=clamp(point.y,marginY,geometry.height-marginY);
        const bank=clamp((point.x-flight.previous.x)*.5,-6,6);flight.previous=point;paint(helper,point,bank);
      }
      actors();for(const h of helpers)if(!h.node.hidden){globalThis.VabesCrewMotion?.apply(h.node,h.heroId,sceneTime,{active:animate&&owned,role:h.kind,visiting:!!h.node.dataset?.visitGesture});globalThis.VabesAgentSettings?.animate(h.heroId,h.node,sceneTime);}updateLinks(true);
    }
    layout();
    return {layout,notify,tick,reset,setVisible,get visible(){return visible;},get transitioning(){return !!presence;},get count(){return helpers.length;},get mainId(){return mainCharacterId();},get roster(){return helpers.map(helper=>({id:helper.heroId,kind:helper.kind,side:helper.side,slot:helper.slot,rank:helper.hero?.rank}));},destroy(){if(destroyed)return;destroyed=true;presence=null;reset();root.remove();entry.count--;if(!entry.count){entry.node.remove();styles.delete(doc);}}};
  }
  globalThis.VabesHomeAssistants=Object.freeze({mount,layoutPositions,visibilityStorageKey:VISIBILITY_STORAGE,buildRoster,officeMetrics,version:5});
})();
