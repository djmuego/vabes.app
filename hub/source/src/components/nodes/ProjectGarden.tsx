import type { constructionStage } from '../../layout/construction';

import type { GardenStyle } from '../../layout/garden';
import { HempCanopy } from './HempCanopy';

type Stage = NonNullable<ReturnType<typeof constructionStage>>['code'];

export const GARDEN_STAGE_LABELS: Record<Stage, string> = {
  '01': 'Посев',
  '02': 'Первые всходы',
  '03': 'Молодое растение',
  '04': 'Цветение',
  '05': 'Урожай',
};

const HEMP = { shade: '#447555', leaf: '#7eb66c', light: '#c8db87', flower: '#fff0b2', fruit: '#e0c957' };

const SHOOTS = [
  { x: 51, y: 97, direction: -1 },
  { x: 78, y: 109, direction: 1 },
  { x: 108, y: 94, direction: 1 },
] as const;

function FloweringPlant({ rose, mature, flowering }: { rose: boolean; mature: boolean; flowering: boolean }) {
  const blooming = mature || flowering;
  return <g>
    <path d="M80 107V38m0 47L55 71m25 25 25-19" stroke="#567447" strokeWidth={rose ? 3.5 : 5} strokeLinecap="round" />
    <path d="M79 85C55 87 43 76 44 61c19-2 32 8 35 24Zm3 11c1-18 13-28 32-26 0 16-14 29-32 26Z" fill="#78a75e" stroke="#bdd28a" strokeWidth="1" />
    <path d="M51 69l24 14m11 8 20-13" stroke="#cbdba3" strokeOpacity=".6" />
    {rose ? <>
      <path d="M80 63 61 49m19 28 24-19" stroke="#567447" strokeWidth="2.5" />
      {(mature ? [[80,35,1],[58,48,.6],[108,56,.72]] : [[80,39,blooming ? .9 : .48]]).map(([x,y,scale]) => (
        <g key={x} transform={`translate(${x} ${y}) scale(${scale})`}>
          <path d="M-14 7q14 18 28 0l-8 2-6 8-5-8Z" fill="#557a46" />
          <path d="M0-17c8-5 17 0 17 7 10 2 9 14 2 17-1 11-12 16-20 9-10 5-21-2-19-11-9-6-5-17 3-18 2-7 11-9 17-4Z" fill="#cf6b81" stroke="#eeb7b0" strokeWidth="1.4" />
          <path d="M-12-5c6-6 15-6 20 0 6 7 1 14-6 14-9 0-12-7-6-11 4-3 10 0 7 4M-16 5q6 13 18 10M7-11q11 4 11 14" fill="none" stroke="#f3c0b5" strokeWidth="1.7" strokeLinecap="round" />
        </g>
      ))}
    </> : <g transform={`translate(80 ${blooming ? 34 : 44}) scale(${mature ? 1 : blooming ? .85 : .48})`}>
      {Array.from({length: 12}, (_,index) => <path key={index} transform={`rotate(${index * 30})`}
        d="M-4-10C-14-20-7-34 0-35c8 6 12 17 4 25Z" fill={index % 2 ? '#e7b64e' : '#f5cf69'} stroke="#ffe2a1" strokeWidth=".8" />)}
      <circle r="15" fill="#765035" stroke="#e6bc62" strokeWidth="2" />
      <circle r="10" fill="#95693e" />
      {[[-5,-5],[3,-7],[8,0],[2,5],[-6,5],[-1,-1]].map(([x,y]) => <circle key={x} cx={x} cy={y} r="1.5" fill="#e3b56c" />)}
    </g>}
  </g>;
}

function GardenCanopy({ variant, mature, flowering }: {
  variant: Exclude<GardenStyle, 'hemp'>; mature: boolean; flowering: boolean;
}) {
  if (variant === 'rose' || variant === 'sunflower') return <FloweringPlant rose={variant === 'rose'} mature={mature} flowering={flowering} />;
  const tree = variant === 'tree' || variant === 'oak' || variant === 'wisdom';
  const oak = variant === 'oak';
  const wisdom = variant === 'wisdom';
  const tomato = variant === 'tomato';
  const color = wisdom ? '#79a988' : oak ? '#648b51' : tree ? '#70a56a' : tomato ? '#6a9c58' : '#4f876a';
  const crown = wisdom
    ? 'M28 57c-7-20 11-32 29-31 8-21 39-24 50-7 23-2 40 13 33 34-6 15-25 21-42 16-19 14-52 10-70-12Z'
    : oak ? 'M27 64c-8-13-2-27 13-29-2-15 13-23 25-18 5-15 25-16 32-3 18-8 34 3 32 18 19 1 23 20 11 32-15 16-36 15-52 8-20 12-48 9-61-8Z'
    : tree
      ? 'M47 62c-9-18 4-32 17-31 8-16 29-15 36-2 17-2 28 15 22 29-11 18-55 24-75 4Z'
      : 'M40 82c-4-12 7-24 20-24 7-15 27-18 38-8 13-2 27 9 24 23-1 16-19 22-39 17-18 8-39 4-43-8Z';
  return <g>
    <path d={tree ? 'M80 106V49m0 33L58 60m22 18 28-27' : 'M80 106 58 73m22 33 24-35m-24 35V64'}
      stroke={tree ? '#825e43' : '#476544'} strokeWidth={wisdom || oak ? 9 : tree ? 6 : 3} strokeLinecap="round" />
    <path d={crown} fill={color} stroke="#adc589" strokeOpacity=".55" strokeWidth="1.6" />
    <path d={tree ? 'M54 52q24-18 57-9m-48 20q25-2 46-13' : 'M50 78q17-14 30-13m-7 17q16-17 37-13'}
      stroke="#c4db96" strokeOpacity=".52" fill="none" strokeLinecap="round" />
    {oak && <>
      <path d="M79 104q-5-21-2-36m7 38 4-31m-15 27-15 8m30-8 16 8" stroke="#be9460" strokeWidth="2" strokeLinecap="round" />
      <path d="M39 53q6-14 17-11m48-15q16 2 18 12m-29 17q18 10 32-3" fill="none" stroke="#9fbc75" strokeWidth="2" strokeLinecap="round" />
      {mature && [[48,62],[104,53],[122,63]].map(([x,y]) => <g key={x} transform={`translate(${x} ${y})`}><path d="M-3 0q3 9 6 0" fill="#c8a373"/><path d="M-4 0q4-6 8 0Z" fill="#7b6544" stroke="#d1bb88" strokeWidth=".7"/></g>)}
    </>}
    {!tree && (mature || flowering || tomato) && (tomato ? [[58,78],[91,71],[104,84]] : [[58,76],[70,65],[83,79],[96,65],[108,78]]).map(([x,y]) => (
      <g key={x}>
        <circle cx={x} cy={y} r={tomato ? (mature ? 6 : 4) : 3} fill={tomato ? '#df6750' : '#b2a0db'} />
        {tomato && <path d={`M${x-2} ${y-4}l2 2 3-2`} stroke="#d2df9b" strokeWidth="1.2" />}
      </g>
    ))}
    {wisdom && <>
      <path d="M47 48q32-21 74-10M63 58q30 0 50-11" stroke="#d2d9a1" strokeOpacity=".6" fill="none" />
      <path d="M72 106q8-13 16 0m-19-1-9 5m32-7 10 4" stroke="#b89360" strokeWidth="2" strokeLinecap="round" />
      {mature && <g fill="#eedc91"><circle cx="49" cy="44" r="1.8"/><circle cx="104" cy="31" r="1.6"/><circle cx="119" cy="54" r="1.8"/></g>}
    </>}
  </g>;
}

export function ProjectGarden({ stage, variant, readiness }: { stage: Stage | null; variant: GardenStyle; readiness?: number | null }) {
  const plant = HEMP;
  const mature = stage === '05';
  const flowering = stage === '04';
  const established = stage === '03' || flowering || mature;


  return (
    <svg className="gx-project-garden" aria-hidden="true" viewBox="0 0 160 130" preserveAspectRatio="xMidYMax meet" fill="none">
      <ellipse cx="80" cy="117" rx="59" ry="8" fill="#122f28" opacity=".2" />
      {stage === null ? (
        <g stroke="currentColor" strokeDasharray="3 3">
          <path d="m18 96 62-22 62 22-62 25z" fill="currentColor" fillOpacity=".06" strokeOpacity=".58" />
          <path d="m35 101 62-22m-45 29 62-22m-44 29 62-22m-97-2 65 23M53 84l64 23" strokeOpacity=".3" />
          <path d="M79 93V58m0 12 15-4-15-5" strokeDasharray="none" strokeOpacity=".6" strokeLinecap="round" />
        </g>
      ) : (
        <>
          <path d="M22 95 30 115c9 15 92 15 101 0l8-20Z" fill="#92664e" stroke="#c9a16d" strokeWidth="1.2" />
          <path d="m30 104 4 12c15 10 72 11 88 1" fill="none" stroke="#d9b07d" strokeOpacity=".6" strokeWidth="2" />
          <ellipse cx="80" cy="95" rx="59" ry="18" fill="#b2865b" stroke="#e4c191" strokeWidth="2" />
          <ellipse cx="80" cy="95" rx="51" ry="13" fill="#5f4b39" />
          <path d="m43 95 6-2m63 5 5-1m-60 5 5 1m31-15 5 1" stroke="#a58b62" strokeWidth="1.5" strokeLinecap="round" />
          <path d="m72 115-4 3 4 3m16-6 4 3-4 3m-5-7-3 8" fill="none" stroke="#f0ce92" strokeWidth="1.6" strokeLinecap="round" />
          <g transform="translate(13 95) rotate(-20)">
            <path d="M0 0v25m-4-28v6h8v-6m-4 0v6" stroke="#9b865c" strokeWidth="1.7" strokeLinecap="round" />
            <path d="M10 23V7m-3-6q3-4 6 0v7h-6Z" stroke="#c2d0b4" fill="#6c9c8b" strokeWidth="1.3" strokeLinecap="round" />
          </g>
          {stage === '01' ? (
            <path d="m51 93 3-1m10 9 3-1m12-6 3-1m17-5 3-1m-20 18 3-1m22-7 3-1" stroke="#e7c182" strokeWidth="2" strokeLinecap="round" />
          ) : null}
          {stage === '02' ? SHOOTS.map(({ x, y, direction }) => (
            <g key={x} transform={`translate(${x} ${y}) scale(${direction} 1)`}>
              <path d="M0 0c0-7 1-10 3-14" stroke={plant.light} strokeWidth="1.5" strokeLinecap="round" />
              <path d="M1-6c-6 0-10-4-10-8 6 0 10 3 10 8Zm1-5c0-6 4-9 10-10 0 6-4 10-10 10Z" fill={plant.leaf} />
            </g>
          )) : null}
          {established && variant !== 'hemp' ? (
            <g transform={stage === '03' ? 'translate(16 21) scale(.8)' : undefined}>
              <GardenCanopy variant={variant} mature={mature} flowering={flowering} />
            </g>
          ) : established && (stage === '03' || stage === '04' || stage === '05') ? (
            <HempCanopy stage={stage} readiness={readiness} />
          ) : null}
        </>
      )}
    </svg>
  );
}
