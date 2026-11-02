import React, {useEffect,useMemo,useState} from 'react';
import {createRoot} from 'react-dom/client';
import {SceneStage} from './source/SceneStage';
import {deriveScene} from './source/scene-state';
import fallbackTexture from './source/assets/core-reference-direct.webp';
const view=deriveScene({online:false,micOn:false,capturing:false,processing:false,privacy:false,inputLevel:0,outputLevel:0,tasks:[],errorKey:'offline'});

function ColdBlueDoubleMoon({active,reduced}:{active:boolean;reduced:boolean}) {
 return <div data-renderer="vabes-cold-double-moon" data-active={String(active&&!reduced)} aria-label="Холодная луна Luna" role="img" style={{position:'absolute',inset:0,overflow:'hidden',borderRadius:'50%',pointerEvents:'none'}}>
  <style>{`.vabes-cold-moon-layer{position:absolute;inset:0;width:100%;height:100%;object-fit:contain;filter:grayscale(1) brightness(1.12) hue-rotate(196deg) saturate(2.6);opacity:.72;mix-blend-mode:screen;mask-image:radial-gradient(circle,#000 0 46%,transparent 62%);animation:vabes-cold-moon-turn 88s linear infinite}.vabes-cold-moon-layer+img{opacity:.38;animation-direction:reverse;animation-duration:118s}[data-renderer=vabes-cold-double-moon][data-active=false] img{animation-play-state:paused}@keyframes vabes-cold-moon-turn{to{transform:rotate(360deg)}}@media(prefers-reduced-motion:reduce){.vabes-cold-moon-layer{animation:none!important}}`}</style>
  <img className="vabes-cold-moon-layer" src={fallbackTexture} alt="" draggable={false}/><img className="vabes-cold-moon-layer" src={fallbackTexture} alt="" draggable={false}/>
 </div>;
}

function Sphere({host}:{host:HTMLElement}){const [size,setSize]=useState(host.clientWidth||500),[active,setActive]=useState(!document.hidden),[visible,setVisible]=useState(true);const compact=useMemo(()=>({sphere:size*.78}),[size]);useEffect(()=>{const resize=new ResizeObserver(()=>setSize(host.clientWidth||500));resize.observe(host);let inViewport=true;const changed=()=>{setActive(!document.hidden);setVisible(inViewport&&document.body.classList.contains('home-view'));};const intersection=new IntersectionObserver(entries=>{inViewport=entries[0]?.isIntersecting!==false;changed();});intersection.observe(host);const presentation=new MutationObserver(changed);presentation.observe(document.body,{attributes:true,attributeFilter:['class']});changed();document.addEventListener('visibilitychange',changed);return()=>{resize.disconnect();intersection.disconnect();presentation.disconnect();document.removeEventListener('visibilitychange',changed);};},[host]);return <SceneStage view={view} variant="image" compact={compact} low active={active&&visible} reduced={matchMedia('(prefers-reduced-motion: reduce)').matches} linksVisible={false} fallback={<ColdBlueDoubleMoon active={active&&visible} reduced={matchMedia('(prefers-reduced-motion: reduce)').matches}/>}/>;}
globalThis.VabesLunaScene={mount(host:HTMLElement){const root=createRoot(host);root.render(<Sphere host={host}/>);return()=>root.unmount();}};
