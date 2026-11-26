type HempStage = '03' | '04' | '05';

// Deliberately illustrated growth stages, not a simulation of cultivation.
const LEAFLETS = [
  [-72, .42], [-47, .69], [-24, .9], [0, 1], [24, .9], [47, .69], [72, .42],
] as const;

function FanLeaf({ x, y, scale = 1, rotate = 0, back = false }: {
  x: number; y: number; scale?: number; rotate?: number; back?: boolean;
}) {
  return <g transform={`translate(${x} ${y}) rotate(${rotate}) scale(${scale})`}>
    {LEAFLETS.map(([angle, length]) => <g key={angle} transform={`rotate(${angle}) scale(${length})`}>
      <path d="M0 1-2-4-4-7-2.8-8.5-5.1-12-3.4-12.4-5.3-17-3.7-16.7-4.7-22-3.1-21.6-3.2-27-1.8-26.5 0-37 1.8-26.5 3.2-27 3.1-21.6 4.7-22 3.7-16.7 5.3-17 3.4-12.4 5.1-12 2.8-8.5 4-7 2-4Z"
        fill={back ? '#397456' : angle < 0 ? '#5c9c58' : '#7eb469'}
        stroke={back ? '#739a66' : '#bad28a'} strokeWidth=".55" strokeLinejoin="round" />
      <path d="M0 0V-32m0 21-3-3m3-3-2.5-3M0-8l3-4m-3-7 2.3-4"
        stroke={back ? '#8faf77' : '#d4df9a'} strokeWidth=".55" strokeOpacity={back ? .5 : .8} strokeLinecap="round" />
    </g>)}
    <path d="M0 1 1 7" stroke={back ? '#4c8057' : '#94b870'} strokeWidth="1.2" strokeLinecap="round" />
  </g>;
}

const BRACTS = [
  [0, -31, .67, -12], [-4, -25, .82, -28], [4, -24, .85, 25],
  [-6, -18, .95, -25], [3, -18, 1, 24], [-5, -11, 1, -30],
  [6, -10, .95, 25], [0, -5, 1, 8],
] as const;

function FlowerCluster({ x, y, scale, rotate = 0 }: { x: number; y: number; scale: number; rotate?: number }) {
  return <g transform={`translate(${x} ${y}) rotate(${rotate}) scale(${scale})`}>
    <path d="M0 3c-8 1-14-4-11-10-5-5-3-10 1-13-2-5 0-9 5-10-1-5 3-7 5-10 4 3 7 6 6 10 6 0 8 6 5 10 6 4 6 10 2 13 3 6-5 12-13 10Z"
      fill="#416e46" stroke="#afc180" strokeWidth=".8" strokeLinejoin="round" />
    <path d="m-7-17-9-10 5 1-2-7 10 10m10 9 12-11-7 2 2-8-12 10m-10 16-13-6 5-1-2-6 13 7m12 3 13-7-5-1 1-5-12 9"
      fill="#78a458" stroke="#c1ce89" strokeWidth=".5" strokeLinejoin="round" />
    {BRACTS.map(([bx, by, size, angle], index) => <g key={index} transform={`translate(${bx} ${by}) rotate(${angle}) scale(${size})`}>
      <path d="M0-5c5 1 7 6 3 10-3 3-8 0-8-4 0-3 2-5 5-6Z"
        fill={index % 2 ? '#91af64' : '#a8bd75'} stroke="#c5d494" strokeWidth=".55" />
      <path d="M-1 0q-4-3-2-6m5 7q4-3 3-6" fill="none" stroke="#e4bd77" strokeWidth=".75" strokeLinecap="round" />
      <path d="M-2 2h.1m4-2h.1" stroke="#f1e7b5" strokeWidth=".9" strokeLinecap="round" />
    </g>)}
  </g>;
}

export function HempCanopy({ stage, readiness }: { stage: HempStage; readiness?: number | null }) {
  const flowering = stage !== '03';
  const mature = stage === '05';
  const ripeness = typeof readiness === 'number' && Number.isFinite(readiness)
    ? Math.min(1, Math.max(0, (readiness - 70) / 30)) : mature ? 1 : .25;
  const bloom = .5 + ripeness * .5;
  const spread = mature ? 1 : flowering ? .94 : .78;

  return <g data-plant-detail="hemp-canopy-v2" transform={`translate(80 105) scale(${spread}) translate(-80 -105)`}>
    <g opacity=".94">
      <FanLeaf x={54} y={76} scale={.86} rotate={-37} back />
      <FanLeaf x={108} y={77} scale={.88} rotate={36} back />
      <FanLeaf x={80} y={60} scale={1.02} rotate={-3} back />
      {flowering && <>
        <FanLeaf x={41} y={93} scale={.87} rotate={-54} back />
        <FanLeaf x={119} y={94} scale={.88} rotate={54} back />
        <FanLeaf x={62} y={58} scale={.72} rotate={-25} back />
        <FanLeaf x={97} y={59} scale={.79} rotate={22} back />
      </>}
    </g>
    <path d="M80 108c-4-26 1-53 0-78M80 99c-13-12-25-25-29-46m30 48c14-14 25-31 29-50M79 106C61 103 41 87 36 71m46 35c18-10 31-22 42-38"
      stroke="#3c6d45" strokeWidth="3.7" strokeLinecap="round" />
    <path d="M80 106c-3-25 2-50 0-74M79 96C67 83 57 70 53 55m29 43c12-15 23-29 26-45"
      stroke="#a5bd70" strokeWidth="1.1" strokeLinecap="round" />
    <FanLeaf x={61} y={82} scale={.86} rotate={-42} />
    <FanLeaf x={100} y={82} scale={.9} rotate={40} />
    <FanLeaf x={80} y={68} scale={.98} rotate={2} />
    {flowering && <>
      <FlowerCluster x={52} y={72} scale={bloom * .73} rotate={-15} />
      <FlowerCluster x={109} y={72} scale={bloom * .77} rotate={14} />
      <FlowerCluster x={79} y={53} scale={bloom} rotate={-2} />
      {mature && <>
        <FlowerCluster x={37} y={91} scale={.6} rotate={-28} />
        <FlowerCluster x={125} y={90} scale={.62} rotate={25} />
      </>}
    </>}
    <FanLeaf x={47} y={99} scale={.84} rotate={-52} />
    <FanLeaf x={113} y={99} scale={.86} rotate={50} />
    <FanLeaf x={73} y={104} scale={.9} rotate={-19} />
    <FanLeaf x={92} y={103} scale={.74} rotate={29} />
    {mature && <>
      <FlowerCluster x={66} y={89} scale={.63} rotate={-12} />
      <FlowerCluster x={96} y={89} scale={.66} rotate={12} />
      <FanLeaf x={62} y={107} scale={.58} rotate={-60} />
      <FanLeaf x={104} y={106} scale={.6} rotate={60} />
    </>}
  </g>;
}
