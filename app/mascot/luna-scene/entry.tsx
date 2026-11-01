import React, {useEffect,useMemo,useState} from 'react';
import {createRoot} from 'react-dom/client';
import {SceneStage} from './source/SceneStage';
import {deriveScene} from './source/scene-state';
import fallbackTexture from './source/assets/core-reference-direct.webp';
const view=deriveScene({online:false,micOn:false,capturing:false,processing:false,privacy:false,inputLevel:0,outputLevel:0,tasks:[]});

function FallbackSphere({active,reduced}:{active:boolean;reduced:boolean}) {
 return <div data-renderer="vabes-champagne-fallback" data-active={String(active&&!reduced)} aria-label="Золотистая сфера Vabes" role="img" style={{position:'absolute',inset:0,overflow:'hidden',borderRadius:'50%',pointerEvents:'none'}}>
  <style>{`.vabes-sphere-fallback-layer{position:absolute;inset:0;width:100%;height:100%;object-fit:contain;filter:grayscale(1) sepia(1) saturate(2.3) brightness(1.08);mask-image:radial-gradient(circle,#000 0 44%,transparent 61%);opacity:.64;mix-blend-mode:screen;animation:vabes-sphere-fallback-turn 70s linear infinite}.vabes-sphere-fallback-layer+img{opacity:.14;animation-direction:reverse;animation-duration:110s}[data-renderer=vabes-champagne-fallback][data-active=false] img{animation-play-state:paused}@keyframes vabes-sphere-fallback-turn{to{transform:rotate(360deg)}}@media(prefers-reduced-motion:reduce){.vabes-sphere-fallback-layer{animation:none!important}}`}</style>
  <img className="vabes-sphere-fallback-layer" src={fallbackTexture} alt="" draggable={false}/><img className="vabes-sphere-fallback-layer" src={fallbackTexture} alt="" draggable={false}/>
  <span style={{position:'absolute',inset:0,background:'radial-gradient(circle,#000 0 24%,#000e 30%,transparent 41%)'}}/>
 </div>;
}

function Sphere({host}:{host:HTMLElement}){const [size,setSize]=useState(host.clientWidth||500),[active,setActive]=useState(!document.hidden),[visible,setVisible]=useState(true);const compact=useMemo(()=>({sphere:size*.78}),[size]);useEffect(()=>{const resize=new ResizeObserver(()=>setSize(host.clientWidth||500));resize.observe(host);let inViewport=true;const changed=()=>{setActive(!document.hidden);setVisible(inViewport&&document.body.classList.contains('home-view'));};const intersection=new IntersectionObserver(entries=>{inViewport=entries[0]?.isIntersecting!==false;changed();});intersection.observe(host);const presentation=new MutationObserver(changed);presentation.observe(document.body,{attributes:true,attributeFilter:['class']});changed();document.addEventListener('visibilitychange',changed);return()=>{resize.disconnect();intersection.disconnect();presentation.disconnect();document.removeEventListener('visibilitychange',changed);};},[host]);return <SceneStage view={view} compact={compact} low active={active&&visible} reduced={matchMedia('(prefers-reduced-motion: reduce)').matches} linksVisible={false} fallback={<FallbackSphere active={active&&visible} reduced={matchMedia('(prefers-reduced-motion: reduce)').matches}/>}/>;}
globalThis.VabesLunaScene={mount(host:HTMLElement){const root=createRoot(host);root.render(<Sphere host={host}/>);return()=>root.unmount();}};
