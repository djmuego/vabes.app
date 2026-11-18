import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { siteMachineIdentity, siteMachineMotion } from './siteMachineryMotion';
import { observeSiteMachineryAvailability } from './siteMachineryAvailability';
import type { BuildingEffect } from '../../live/buildingActivity';

function MachineBase() {
  return <>
    <ellipse cx="72" cy="99" rx="29" ry="5" fill="#18332d" opacity=".24" />
    <path d="m47 88 24-7 28 8-24 9Z" fill="#53675e" stroke="#c3bc94" />
    <path d="M47 88v7l28 8 24-8v-6l-24 9Z" fill="#344d46" stroke="#94a98b" strokeWidth=".8" />
    <path d="m52 91 19 6m11-1 12-4" stroke="#d3b881" strokeWidth="2" strokeLinecap="round" />
  </>;
}

function Load() {
  return <g className="gx-site-machine__load">
    <path d="m18 58 11-6 12 6v13l-12 7-11-7Z" fill="#7eaaa3" stroke="#d6dac0" strokeLinejoin="round" />
    <path d="m18 58 11 7 12-7M29 65v13" fill="none" stroke="#d6dac0" />
    <path d="m25 55 12 7v7m-15-5 4 2" stroke="#c6b17c" strokeWidth="2" />
  </g>;
}

function ConstructionMachine({ crane }: { crane: boolean }) {
  return <>
    <MachineBase />
    {crane ? <>
      <path d="M74 87V25h9v62Z" fill="#937243" stroke="#e0c38b" />
      <path d="m75 30 7 7-7 7 7 7-7 7 7 7-7 7 7 7-7 6" fill="none" stroke="#e2c58c" strokeWidth="1.3" />
      <path d="m15 25 65-8 21 10-86 3Z" fill="#9b7b4a" stroke="#e1c899" strokeLinejoin="round" />
      <path d="m21 26 11-5 10 4 11-6 11 4 14-6 9 9M32 21v6m21-8v7" fill="none" stroke="#e4cda1" />
      <rect x="88" y="26" width="13" height="9" rx="1.5" fill="#496860" stroke="#c8cba6" />
      <path d="M74 47h-9v11h9" fill="#5f8e86" stroke="#d1c59a" />
      <path className="gx-site-machine__cable" d="M29 28v24" fill="none" stroke="#e4dbb8" strokeWidth="1.8" />
      <g className="gx-site-machine__hoist">
        <path d="m25 52 4 5 4-5" fill="none" stroke="#e4dbb8" strokeWidth="1.8" strokeLinecap="round" />
        <Load />
        <path className="gx-site-machine__bit" d="m29 57-6 3 6 3-6 3 6 3-6 3v7" fill="none" stroke="#e0e2c8" strokeWidth="2" />
      </g>
    </> : <>
      <path d="M65 87V75h19v12l-9 4Z" fill="#8c754e" stroke="#d5c595" />
      <g className="gx-site-machine__arm">
        <path d="m75 77-11-32-33 7" fill="none" stroke="#6d583c" strokeWidth="10" strokeLinecap="round" strokeLinejoin="round" />
        <path d="m75 76-11-32-33 7" fill="none" stroke="#d2b67d" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
        <path d="m80 73-9-24m-12-8-25 5" fill="none" stroke="#f0dfb1" strokeWidth="1.5" />
        <circle cx="64" cy="45" r="5" fill="#3b625a" stroke="#e4ca91" strokeWidth="2" />
        <circle cx="75" cy="77" r="5.5" fill="#47695f" stroke="#e4ca91" strokeWidth="2" />
        <path d="M30 52v4m-8 2 7-3 9 3m-16 0v6m16-6v6" stroke="#dce1c5" fill="none" strokeWidth="2.3" strokeLinecap="round" />
        <Load />
        <path className="gx-site-machine__bit" d="m29 57-6 3 6 3-6 3 6 3-6 3v7" fill="none" stroke="#e0e2c8" strokeWidth="2" />
      </g>
    </>}
    <circle className="gx-site-machine__beacon" cx="80" cy="19" r="2.2" fill="#b3e0cc" />
    <path className="gx-site-machine__scan" d="M76 61 21 80M76 61 31 45" fill="none" stroke="#acdcd7" strokeOpacity=".75" strokeWidth="1" />
  </>;
}

function GardenCart() {
  return <>
    <ellipse cx="74" cy="99" rx="28" ry="4" fill="#1f4135" opacity=".23" />
    <g className="gx-site-machine__sprayer" fill="none" strokeLinecap="round" strokeLinejoin="round">
      <g className="gx-site-machine__sprayer-mast">
        <path d="M92 80V-92" stroke="#566d5f" strokeWidth="6" />
        <path d="M92 78V-92" stroke="#d1b783" strokeWidth="2.8" />
        <path d="M96 73V-85" stroke="#9bb9a6" strokeWidth="1.2" />
      </g>
      <g className="gx-site-machine__sprayer-head">
        <g className="gx-site-machine__sprayer-jib">
          <path d="m92-92-122-12" stroke="#617d70" strokeWidth="5.5" />
          <path d="m92-93-122-12" stroke="#d9c591" strokeWidth="2.2" />
          <path d="m90-88-117-12" stroke="#a4c7b5" strokeWidth="1.2" />
        </g>
        <circle cx="92" cy="-92" r="4.3" fill="#3c6659" stroke="#e0ca97" strokeWidth="1.6" />
      </g>
      <g className="gx-site-machine__sprayer-tip">
        <path d="M-30-104v8" stroke="#d6c28d" strokeWidth="3.4" />
        <path d="m-35-96 10 0 3 5-16 0Z" fill="#79ada2" stroke="#d8dfbd" strokeWidth="1.2" />
        <path d="M-35-89h10" stroke="#b8e0df" strokeWidth="1.2" strokeDasharray=".5 2" />
        <g className="gx-site-machine__overhead-water" stroke="#98d8e1" strokeWidth="1.4" strokeDasharray="2.5 4">
          <path d="M-34-86q-10 29-13 60M-30-86v73m4-73q11 30 15 63" />
          <path d="M-32-83q-4 31-5 62m9-62q5 32 5 67" strokeOpacity=".65" strokeWidth="1" />
        </g>
      </g>
    </g>
    <path d="m48 86 23-7 28 8-25 9Z" fill="#6a8970" stroke="#ced8ad" />
    <path d="M49 86v8l25 8 24-8v-7l-24 9Z" fill="#435e50" stroke="#9eb590" />
    <circle cx="56" cy="96" r="5" fill="#263e36" stroke="#c8b888" strokeWidth="1.7" />
    <circle cx="88" cy="98" r="5" fill="#263e36" stroke="#c8b888" strokeWidth="1.7" />
    <path d="M98 87V70l-10-3" fill="none" stroke="#b3baa0" strokeWidth="2.4" strokeLinecap="round" />
    <path d="M61 57q13-8 25 0v25q-13 10-25 0Z" fill="#4f8b86" stroke="#c4d9b5" strokeWidth="1.4" />
    <ellipse cx="73.5" cy="57" rx="12.5" ry="4.2" fill="#80b1a0" stroke="#d3dfbb" />
    <path d="M69 51h9v5h-9Z" fill="#b5a16b" stroke="#e4d3a5" />
    <path d="M82 63v14" stroke="#d9e9ce" strokeWidth="2" strokeLinecap="round" />
    <path d="M82 72v5" stroke="#94dcdf" strokeWidth="3" strokeLinecap="round" />
    <path d="M85 80q8 1 7-6V66" fill="none" stroke="#345f55" strokeWidth="3" />
    <g className="gx-site-machine__pump">
      <circle cx="92" cy="78" r="4" fill="#4e7d68" stroke="#d8c494" strokeWidth="1.3" />
      <path d="m89 78h6m-3-3v6" stroke="#e1d5ac" strokeWidth=".8" />
    </g>
    <g className="gx-site-machine__tray">
      <path d="m32 80 11-4 13 4-11 5Z" fill="#9b7950" stroke="#d8c697" />
      <path d="M32 80v8l13 4 11-5v-7l-11 5Z" fill="#68573c" stroke="#b2b184" />
      <path d="M42 80V66m7 14V64" stroke="#b9ce91" strokeWidth="1.5" />
      <path d="M42 74c-8 0-9-6-9-6 6 0 9 2 9 6Zm0-3c0-6 6-8 6-8 2 5-1 7-6 8Zm7 2c0-7 7-9 7-9 0 7-3 9-7 9Z" fill="#8fb881" />
    </g>
    <path className="gx-site-machine__soil" d="m25 79 2 1m-7 4 2 1m9 3 2 1" stroke="#c9a775" strokeWidth="2.3" strokeLinecap="round" />
    <g className="gx-site-machine__shears" fill="none" stroke="#d3d8b1" strokeWidth="2" strokeLinecap="round">
      <circle cx="35" cy="65" r="4" /><circle cx="44" cy="65" r="4" />
      <path d="m37 61 9-16m-4 16-9-16" />
    </g>
    <circle className="gx-site-machine__beacon" cx="92" cy="68" r="2" fill="#c0e3c2" />
  </>;
}

export function SiteMachinery({ projectId, garden, effect, working = false }: { projectId: string; garden: boolean; effect?: BuildingEffect; working?: boolean }) {
  const host = useRef<SVGSVGElement>(null);
  const [available, setAvailable] = useState(false);
  useEffect(() => {
    if (!host.current) return;
    return observeSiteMachineryAvailability(host.current, setAvailable);
  }, []);
  const identity = siteMachineIdentity(projectId);
  return <svg ref={host} className="gx-site-machine" data-family={garden ? 'garden' : identity.crane ? 'crane' : 'arm'}
    data-motion={available ? siteMachineMotion(garden, effect, working) : 'rest'} data-available={available}
    viewBox="0 0 110 110" aria-hidden="true"
    style={{ '--machine-duration': `${identity.duration}s`, '--machine-service-duration': `${identity.serviceDuration}s`, '--machine-service-delay': `${identity.serviceDelay}s` } as CSSProperties}>
    {garden ? <GardenCart /> : <ConstructionMachine crane={identity.crane} />}
  </svg>;
}
