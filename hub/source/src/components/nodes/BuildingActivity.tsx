import { useEffect, useState, type ReactNode } from 'react';
import {
  subscribeBuildingActivity,
  type BuildingEffect,
  type BuildingPulse,
} from '../../live/buildingActivity';
import '../../styles/building-activity.css';
import { SiteMachinery } from './SiteMachinery';

const descriptions: Record<BuildingEffect, string> = {
  strike: 'Работа молотком',
  sawdust: 'Летят опилки',
  drill: 'Сверлят крепление',
  repair: 'Затягивают крепёж',
  weld: 'Сваривают каркас',
  paint: 'Красят фасад',
  delivery: 'Доставляют материалы',
  masonry: 'Кладут кирпич',
  scan: 'Проверяют строение',
  test: 'Проверяют оборудование',
  fabricate: 'Собирают модуль в префабрикаторе',
  code: 'Проверяют код вдвоём',
  assembly: 'Монтируют модуль бригадой',
  shield: 'Прикрывают напарника',
  gingerbread: 'Делятся пряником',
  watering: 'Поливают растения',
  pruning: 'Обрезают сухие листья',
  feeding: 'Подкармливают растения',
  complete: 'Празднуют завершение',
};

function EffectShape({ effect }: { effect: BuildingEffect }) {
  switch (effect) {
    case 'strike':
      return <>
        <path className="gx-building-effect__main" d="M62 43l3-5 2 5 5 2-5 2-2 5-2-5-5-2z" fill="currentColor" />
        <path className="gx-building-effect__echo" d="M59 40l-3-3m15 14 4 3m-4-14 3-4" stroke="currentColor" />
      </>;
    case 'sawdust':
      return <>
        <path className="gx-building-effect__main" d="M59 52l11-6m-12 3 8-7m-1 10 7-1" stroke="currentColor" />
        <circle className="gx-building-effect__echo" cx="72" cy="43" r="1.5" fill="currentColor" />
        <circle className="gx-building-effect__echo" cx="77" cy="49" r="1" fill="currentColor" />
      </>;
    case 'drill':
      return <>
        <path className="gx-building-effect__main" d="M65 46l8-5m-8 5 10 1m-10-1 7 6" stroke="currentColor" strokeWidth="2" />
        <circle className="gx-building-effect__echo" cx="65" cy="46" r="5" stroke="currentColor" />
      </>;
    case 'repair':
      return <>
        <path className="gx-building-effect__main" d="M67 43l4-3 1-5-5 2-3-2v-5l-4 3v5l3 4-6 6a2 2 0 0 0 3 3z" fill="currentColor" />
        <path className="gx-building-effect__echo" d="M58 35a10 10 0 0 1 16-4m2 4-1-5-4 3" stroke="currentColor" />
      </>;
    case 'weld':
      return <>
        <path className="gx-building-effect__main" d="M65 43l-4-9m4 9 5-12m-5 12 10-4m-10 4 9 6m-9-6-5 8" stroke="currentColor" strokeWidth="1.7" />
        <circle className="gx-building-effect__echo" cx="65" cy="43" r="4" fill="currentColor" />
      </>;
    case 'paint':
      return <>
        <path className="gx-building-effect__main" d="M54 39l14-7v14l-14 8z" fill="currentColor" fillOpacity=".56" />
        <path className="gx-building-effect__echo" d="M55 41l12-6m-9 14v5m6-10v5" stroke="currentColor" strokeWidth="2" />
      </>;
    case 'delivery':
      return <>
        <path className="gx-building-effect__main" d="M63 52l6-4 7 4v7l-7 4-6-4zM63 52l6 4 7-4m-7 4v7" fill="var(--surface)" stroke="currentColor" />
        <path className="gx-building-effect__echo" d="M76 61l5 1m-6 1 3 2" stroke="currentColor" />
      </>;
    case 'masonry':
      return <>
        <path className="gx-building-effect__main" d="M59 43l7-4 8 4v5l-7 4-8-4zM59 43l8 4 7-4m-7 4v5" fill="var(--surface)" stroke="currentColor" />
        <path className="gx-building-effect__echo" d="M57 53l10 4 9-5" stroke="currentColor" />
      </>;
    case 'scan':
      return <>
        <path d="M34 35v-6h6m20 0h6v6m-32 9v6h6m20 0h6v-6" stroke="currentColor" />
        <path className="gx-building-effect__main" d="M36 39h28" stroke="currentColor" strokeWidth="2" />
      </>;
    case 'test':
      return <>
        <circle className="gx-building-effect__echo" cx="64" cy="42" r="9" stroke="currentColor" />
        <circle cx="64" cy="42" r="5" fill="var(--surface)" stroke="currentColor" />
        <path className="gx-building-effect__main" d="M62 42l1.4 1.4 2.7-3" stroke="currentColor" />
      </>;
    case 'fabricate':
      return <>
        <path d="M29 40v-9l21-10 21 10v9M29 31l21 10 21-10M50 41v-9" stroke="currentColor" strokeOpacity=".5"/>
        <path className="gx-building-effect__main" d="m38 34 12-5 12 5v12l-12 6-12-6zm0 0 12 6 12-6M50 40v12" stroke="currentColor" fill="var(--surface)" fillOpacity=".72"/>
        <path className="gx-building-effect__echo" d="M29 25h42m-33-5h24" stroke="currentColor" />
      </>;
    case 'code':
      return <>
        <rect x="34" y="27" width="31" height="21" rx="4" fill="var(--surface)" stroke="currentColor"/>
        <path className="gx-building-effect__main" d="m43 33-4 4 4 4m13-8 4 4-4 4m-5-10-3 12" stroke="currentColor" strokeWidth="1.6"/>
        <path className="gx-building-effect__echo" d="M36 53h27" stroke="currentColor" />
      </>;
    case 'assembly':
      return <>
        <path d="M31 19h38M38 19v7m24-7v7M50 19v10" stroke="currentColor" strokeOpacity=".7"/>
        <path className="gx-building-effect__main" d="m32 38 18-9 18 9v10l-18 9-18-9zm0 0 18 9 18-9M50 47v10" stroke="currentColor" fill="var(--surface)" fillOpacity=".7"/>
        <path className="gx-building-effect__echo" d="M26 51l-5 2m58 0-5-2m-36 9-3 5m27-5 3 5" stroke="currentColor" />
      </>;
    case 'shield':
      return <>
        <path className="gx-building-effect__echo" d="M26 49c4-30 44-37 49-1" stroke="currentColor" strokeOpacity=".6"/>
        <path className="gx-building-effect__main" d="M50 25 64 31v9c0 9-7 14-14 18-7-4-14-9-14-18v-9z" fill="currentColor" fillOpacity=".19" stroke="currentColor" strokeWidth="1.7"/>
        <path d="m44 41 4 4 8-9" stroke="currentColor" strokeWidth="2"/>
      </>;
    case 'gingerbread':
      return <>
        <path className="gx-building-effect__echo" d="M31 30l-4-3m18-6v-4m21 11 4-3m-1 27 5 2m-42-1-5 2" stroke="currentColor" strokeWidth="1.5" />
        <path className="gx-building-effect__main" d="M43 30a6 6 0 1 1 8 5l8 2a2.8 2.8 0 0 1-1 5l-5-1v4l3 7a2.9 2.9 0 0 1-5 2l-3-5-3 5a2.9 2.9 0 0 1-5-2l3-7v-4l-5 1a2.8 2.8 0 0 1-1-5l8-2a6 6 0 0 1-2-5z" fill="var(--surface)" stroke="currentColor" strokeWidth="1.8" />
        <path d="M46 30h.1m4 0h.1m-2.1 9v.1m0 4v.1" stroke="currentColor" strokeWidth="1.7" />
      </>;
    case 'watering':
      return <>
        <path className="gx-building-effect__main" d="M33 29q13-8 26 10m-30-4q11-5 21 6m-26 1q7-4 16 4" stroke="currentColor" strokeWidth="1.7" />
        <path className="gx-building-effect__echo" d="M59 42q-7 8 0 8t0-8zm-9 1q-6 7 0 7t0-7zm-11 6q-6 7 0 7t0-7z" fill="currentColor" />
      </>;
    case 'pruning':
      return <>
        <path className="gx-building-effect__main" d="M42 47c1-13 10-21 21-23-1 13-10 21-21 23zm0 0 12-13" fill="var(--surface)" stroke="currentColor" strokeWidth="1.7" />
        <path className="gx-building-effect__echo" d="m65 39 4-3m-2 10 5 1m-36-12-5-2" stroke="currentColor" strokeWidth="1.6" />
      </>;
    case 'feeding':
      return <>
        <path d="M34 51c10-5 22-5 32 0M39 56c7-2 15-2 22 0" stroke="currentColor" strokeOpacity=".65" />
        <path className="gx-building-effect__main" d="M39 37v5m11-11v8m10-2v6" stroke="currentColor" strokeWidth="2.5" />
        <path className="gx-building-effect__echo" d="M32 28v6m-3-3h6m33-7v6m-3-3h6" stroke="currentColor" strokeWidth="1.4" />
      </>;
    case 'complete':
      return <>
        <path className="gx-building-effect__echo" d="M35 31l-5-6m10-1-1-7m24 7 2-7m3 14 5-5M31 39l-7-1m47 1 6-2" stroke="currentColor" strokeWidth="2" />
        <circle className="gx-building-effect__main" cx="51" cy="28" r="9" fill="var(--surface)" stroke="currentColor" strokeWidth="1.6" />
        <path d="M47 28l3 3 5-6" stroke="currentColor" strokeWidth="1.8" />
      </>;
  }
}

export function BuildingActivity({ projectId, garden, working = false, children }: { projectId: string; garden: boolean; working?: boolean; children: ReactNode }) {
  const [pulse, setPulse] = useState<BuildingPulse | null>(null);

  useEffect(() => {
    let expiry: ReturnType<typeof setTimeout> | undefined;
    const media = window.matchMedia('(prefers-reduced-motion: reduce)');
    const canAnimate = () => !document.hidden && !media.matches && document.documentElement.dataset.hubAnimation !== 'off';
    const clear = () => {
      clearTimeout(expiry);
      setPulse(null);
    };
    const availability = () => { if (!canAnimate()) clear(); };
    const unsubscribe = subscribeBuildingActivity(projectId, (next) => {
      clearTimeout(expiry);
      if (!canAnimate()) { setPulse(null); return; }
      setPulse(next);
      if (next) expiry = setTimeout(() => setPulse(null), next.durationMs);
    });
    const observer = new MutationObserver(availability);
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ['data-hub-animation'] });
    document.addEventListener('visibilitychange', availability);
    media.addEventListener('change', availability);
    return () => {
      clearTimeout(expiry);
      unsubscribe();
      observer.disconnect();
      document.removeEventListener('visibilitychange', availability);
      media.removeEventListener('change', availability);
    };
  }, [projectId]);

  return (
    <div className="gx-construction__art" data-building-activity={pulse?.effect}>
      <div className="gx-building-art__sprite" aria-hidden="true">{children}</div>
      <SiteMachinery projectId={projectId} garden={garden} effect={pulse?.effect} working={working} />
      {pulse ? (
        <span className="gx-building-effect" key={pulse.sequence} data-effect={pulse.effect} title={descriptions[pulse.effect]}>
          <svg aria-hidden="true" viewBox="0 0 100 70" fill="none" strokeLinecap="round" strokeLinejoin="round">
            <EffectShape effect={pulse.effect} />
          </svg>
          {pulse.effect !== 'watering' && pulse.effect !== 'pruning' && pulse.effect !== 'feeding' ? (
          <span className="gx-building-effect__caption">{descriptions[pulse.effect]}</span>
          ) : null}
        </span>
      ) : null}
    </div>
  );
}
