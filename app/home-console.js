/* Decorative console; the Home host remains the only clock and frame owner. */
(() => {
  'use strict';
  const styles=new WeakMap();
  const VISIBILITY_STORAGE='vabes.home.console.visible.v1';
  const clamp=(value,min,max)=>Math.max(min,Math.min(max,Number(value)||0));
  const ease=value=>{value=clamp(value,0,1);return value*value*(3-2*value);};
  const ramp=(time,a,b)=>ease((time-a)/(b-a));
  const portPositions={left:[[5.2,57],[5.5,67],[8.2,75.5]],right:[[94.8,57],[94.5,67],[91.8,75.5]]};
  function install(doc){
    let entry=styles.get(doc);if(entry){entry.count++;return entry;}
    const node=doc.createElement('style');node.id='vabes-home-console-style';node.textContent=`
    .vfh-center[data-console=true]{--vfh-avatar:clamp(187.36px,min(30.86dvh,33.06vw,var(--vfh-main-limit,319.61px)),319.61px)}
    .vfh-figure.vfh-console-figure{height:calc(var(--vfh-avatar)*1.15);isolation:isolate}
    .vfh-figure.vfh-console-figure>.vfh-owl{position:absolute;left:0;top:0;width:var(--vfh-avatar)!important;height:var(--vfh-avatar)!important;z-index:2;filter:drop-shadow(0 6px 8px #0002)}
    .vfh-console{position:absolute;left:50%;top:39%;width:144.5%;aspect-ratio:1916/821;transform:translateX(-50%);z-index:1;pointer-events:none;user-select:none;transition:opacity .2s}
    .vfh-console[hidden]{display:none!important}
    .vfh-console-figure[data-console-theme=hologram]>.vfh-console{width:122.4%}
    .vfh-console-floor{position:absolute;left:12%;top:7%;width:76%;height:80%;border-radius:50%;background:#020303;z-index:0;pointer-events:none}.vfh-console-art{position:relative;z-index:1;display:block;width:100%;height:100%;object-fit:contain;filter:drop-shadow(0 9px 10px #0002);pointer-events:none}.vfh-console-hit{position:absolute;z-index:3;left:7%;right:7%;top:42%;height:24%;border-radius:50%;pointer-events:auto;cursor:pointer;background:transparent}
    .vfh-console-key{position:absolute;z-index:2;width:3.7%;height:6.4%;left:31%;top:62.4%;transform:translate(-50%,-50%);border-radius:50%;background:#c9f5ef;opacity:var(--press,0);box-shadow:0 0 8px 2px #c6eeeb66;mix-blend-mode:screen}
    .vfh-console-key[data-console-key=right]{left:69%}
    .vfh-console-port{position:absolute;width:1px;height:1px;transform:translate(-50%,-50%)}
    .vfh-console-port[data-lit=true]:after{content:'';position:absolute;width:6px;height:6px;left:-3px;top:-3px;background:#b1ded7;border-radius:50%;box-shadow:0 0 8px #b1ded7}
    .vfh-console-figure[data-console-owned=false]>.vfh-console{opacity:.35}
    .vfh-center[data-console=true]>.vfh-name{position:absolute;left:50%;top:calc(var(--vfh-avatar)*1.09);transform:translateX(-50%);margin:0;z-index:4;white-space:nowrap;font-size:clamp(7px,calc(var(--vfh-avatar)*.039),10px);line-height:1;letter-spacing:.18em;color:#e5d4af;text-shadow:0 1px 2px #171713}
    .vfh-console-figure>.vfh-perch{z-index:3;left:21.2%;right:21.2%;top:74.4%;bottom:auto;height:3px;box-shadow:none}
    .vfh-node-icon{position:absolute;width:27px;height:27px;left:8px;top:50%;transform:translateY(-50%);pointer-events:none;opacity:.94;color:#c9b998}
    .vfh-node-icon>svg,.vfh-node-icon>img{width:100%;height:100%;display:block;overflow:visible;object-fit:contain}
    .vfh-node[data-console-side=left]{padding-right:44px}.vfh-node[data-console-side=right]{padding-left:44px}
    .vfh-node[data-console-side=left]>.vfh-node-icon{left:auto;right:8px}
    .vfh-node[data-signal]>.vfh-node-icon{opacity:1;filter:drop-shadow(0 0 5px #aacfc05c)}
    .vfh-packet--activity{fill:#a6c7c1;filter:drop-shadow(0 0 3px #aacfc066)}
    @media(min-width:900px) and (max-height:800px){.vfh-center[data-console=true]{--vfh-avatar:clamp(176.34px,27.55dvh,247.97px)}.vfh-center[data-console=true]>.vfh-name{margin-top:0}.vfh-node-icon{width:25px;height:25px}.vfh-node[data-console-side=left]{padding-right:44px}.vfh-node[data-console-side=right]{padding-left:44px}}
    .vfh-root[data-mobile=true] .vfh-center[data-console=true]{width:100%;min-width:0;--vfh-avatar:min(247.97px,57.31vw)}
    .vfh-root[data-mobile=true] .vfh-node-icon{width:24px;height:24px;left:7px}
    .vfh-root[data-mobile=true] .vfh-node[data-console-side=left]>.vfh-node-icon{left:auto;right:7px}
    .vfh-root[data-mobile=true] .vfh-node[data-console-side=left]{padding-right:38px}.vfh-root[data-mobile=true] .vfh-node[data-console-side=right]{padding-left:38px}
    @media(prefers-reduced-motion:reduce){.vfh-console{transition:none}.vfh-console-key{opacity:0!important}.vfh-console-port:after{display:none}}
    `;doc.head.appendChild(node);entry={node,count:1};styles.set(doc,entry);return entry;
  }
  function mount(figure,options={}){
    const art=globalThis.VabesConsoleArt;if(!figure?.ownerDocument||!art?.src)return null;
    const doc=figure.ownerDocument,entry=install(doc),owl=options.owl;
    const center=figure.parentNode;figure.className+=' vfh-console-figure';center?.setAttribute('data-console','true');
    const box=doc.createElement('div');box.className='vfh-console';box.setAttribute('aria-hidden','true');
    const floor=doc.createElement('span');floor.className='vfh-console-floor';floor.setAttribute('aria-hidden','true');box.appendChild(floor);
    const image=doc.createElement('img');image.className='vfh-console-art';image.alt='';image.width=art.width;image.height=art.height;image.draggable=false;image.src=art.src;box.appendChild(image);
    const hit=doc.createElement('span');hit.className='vfh-console-hit';hit.tabIndex=0;hit.setAttribute('role','button');hit.setAttribute('aria-label','Соединить главный корабль');box.removeAttribute('aria-hidden');box.appendChild(hit);
    const keys={},ports={left:[],right:[]};
    for(const side of ['left','right']){
      const key=doc.createElement('span');key.className='vfh-console-key';key.setAttribute('data-console-key',side);box.appendChild(key);keys[side]=key;
      for(const [index,position]of portPositions[side].entries()){const node=doc.createElement('span');node.className='vfh-console-port';node.setAttribute('data-console-port',side+'-'+index);node.style.left=position[0]+'%';node.style.top=position[1]+'%';box.appendChild(node);ports[side].push(node);}
    }
    figure.appendChild(box);image.addEventListener('load',options.onGeometry||(()=>{}));
    let destroyed=false,queue=[],receipts=[],lastAt=-Infinity,lastCue={side:'left',amount:0},visible=true;
    // The owner pins the console in Home; it never follows character flight.
    if(!options.pinned)try{const saved=(doc.defaultView?.localStorage||globalThis.localStorage)?.getItem(VISIBILITY_STORAGE);if(saved==='true'||saved==='false')visible=saved==='true';}catch{}
    box.hidden=!visible;figure.setAttribute('data-console-visible',String(visible));
    function reset(){queue=[];receipts=[];lastAt=-Infinity;lastCue={side:'left',amount:0};for(const key of Object.values(keys)){key.style.setProperty?.('--press','0');key.removeAttribute('data-active');}for(const side of Object.values(ports))for(const node of side)node.removeAttribute('data-lit');box.removeAttribute('data-press-side');}
    return {
      setVisible(value){
        if(destroyed||typeof value!=='boolean')return {visible,persisted:false,error:destroyed?'disposed':'invalid-visibility'};
        visible=value;box.hidden=!visible;figure.setAttribute('data-console-visible',String(visible));reset();
        if(owl)globalThis.VabesMascotMotion?.attach?.(owl)?.setConsolePress?.({amount:0});
        let persisted=true;try{const storage=doc.defaultView?.localStorage||globalThis.localStorage;if(!storage)throw new Error('Storage unavailable');storage.setItem(VISIBILITY_STORAGE,String(visible));}catch{persisted=false;}
        options.onGeometry?.();return {visible,persisted};
      },
      get visible(){return visible;},
      press(side,kind,at){if(destroyed||!visible)return at;side=side==='left'?'left':'right';at=Number(at)||0;const previous=queue.filter(item=>item.side===side).at(-1);if(previous&&at-previous.began>=-180&&at-previous.began<220)return previous.began+430;const began=Math.max(at,previous?previous.began+650:at);lastAt=began;queue.push({side,kind,began});if(queue.length>16)queue.shift();return began+430;},
      receive(side,at){if(destroyed||!visible)return;side=side==='left'?'left':'right';at=Number(at)||0;receipts.push({side,began:at});const previous=queue.filter(item=>item.side===side).at(-1);queue.push({side,kind:'receive',began:Math.max(at+80,previous?previous.began+650:at+80)});if(queue.length>16)queue.shift();},
      tick(now,{actuate=true,owned=true,theme='natural'}={}){
        if(destroyed)return {side:'left',amount:0};figure.setAttribute('data-console-owned',String(owned));if(figure.getAttribute('data-console-theme')!==theme){figure.setAttribute('data-console-theme',theme);options.onGeometry?.();}
        if(!visible){reset();return {side:'left',amount:0,hands:{left:{amount:0},right:{amount:0}}};}
        queue=queue.filter(item=>now-item.began<1000);receipts=receipts.filter(item=>now-item.began<600);
        let cue={side:'left',amount:0};const light={left:0,right:0},hands={left:{amount:0},right:{amount:0}};
        for(const item of queue){const age=now-item.began,amount=ramp(age,0,390)*(1-ramp(age,510,960));if(actuate&&age>=0){hands[item.side].amount=Math.max(hands[item.side].amount,amount);if(amount>cue.amount)cue={side:item.side,amount};}if(age>=410&&age<750)light[item.side]=Math.max(light[item.side],ramp(age,390,430)*(1-ramp(age,540,760))*.8);}
        for(const item of receipts){const age=now-item.began;if(age>=0)light[item.side]=Math.max(light[item.side],Math.sin(Math.PI*age/600)**2*.6);}
        for(const side of ['left','right']){keys[side].style.setProperty?.('--press',light[side].toFixed(3));keys[side].setAttribute('data-active',String(light[side]>.05));for(const node of ports[side])node.setAttribute('data-lit',String(light[side]>.05));}
        for(const side of ['left','right']){const rect=keys[side].getBoundingClientRect?.();if(rect?.width)hands[side].point={x:rect.left+rect.width/2,y:rect.top+rect.height/2};}cue.hands=hands;cue.point=hands[cue.side].point;
        box.setAttribute('data-press-side',cue.amount>.01?cue.side:'');lastCue=cue;return {...cue};
      },
      port(side,index=1){if(destroyed||!visible)return null;const node=ports[side==='left'?'left':'right'][clamp(Math.round(index),0,2)],r=node?.getBoundingClientRect?.();return r?{x:r.left+r.width/2,y:r.top+r.height/2}:null;},
      get state(){return {...lastCue,pending:queue.length};},
      reset,
      destroy(){if(destroyed)return;destroyed=true;reset();image.removeEventListener?.('load',options.onGeometry);box.remove();figure.className=figure.className.replace(/\s*vfh-console-figure/g,'');figure.removeAttribute('data-console-owned');figure.removeAttribute('data-console-visible');center?.removeAttribute('data-console');entry.count--;if(!entry.count){entry.node.remove();styles.delete(doc);}}
    };
  }
  globalThis.VabesHomeConsole=Object.freeze({mount,visibilityStorageKey:VISIBILITY_STORAGE,version:2});
})();
