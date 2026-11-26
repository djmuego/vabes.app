import { useEffect, useState } from 'react';
import { subscribeCityThought, type CityThoughtLine } from '../live/cityPerformance';
import '../styles/city-performance.css';

export function CityThought({ heroId }: { heroId: string }) {
  const [line, setLine] = useState<CityThoughtLine | null>(null);
  useEffect(() => subscribeCityThought(heroId, setLine), [heroId]);
  if (!line) return null;

  return (
    <span className="gx-city-thought" data-city-thought={line.kind} data-city-hero={heroId} data-city-tip={line.tip || undefined}>
      <svg className="gx-city-thought__cloud" viewBox="0 0 216 108" preserveAspectRatio="none" aria-hidden="true">
        <path vectorEffect="non-scaling-stroke" d="M23 84C5 82 2 69 8 58 3 47 10 33 23 31 27 18 43 12 58 15 67 6 85 2 103 8 116 2 136 4 148 13 164 8 184 17 191 30 207 31 214 44 208 57 215 70 207 84 194 87 188 99 170 104 154 98 141 105 120 106 106 100 91 106 70 104 58 97 43 101 28 95 23 84Z" />
      </svg>
      <span className="gx-city-thought__trail" aria-hidden="true"><i /><i /><i /></span>
      <span className="gx-city-thought__meta">{line.hero}{line.tip ? ' · подсказка' : line.project ? ' · ' + line.project : ''}</span>
      {line.actionLabel && <span className="gx-city-thought__action">{line.actionLabel}</span>}
      {line.dialect && <span className="gx-city-thought__dialect" lang="x-skvora" aria-hidden="true">{line.dialect}</span>}
      <span className="gx-city-thought__text">{line.text}</span>
    </span>
  );
}
