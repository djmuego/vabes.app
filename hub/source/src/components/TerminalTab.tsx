import { useLayoutEffect, useRef } from 'react';
import { RESULT_TAG } from '../adapter/statusAdapter';
import type { LaneView } from '../adapter/types';
import { fmtTime } from '../format';

const TYPE_TONE: Record<string, string> = {
  RELEASE: 'release',
  IMPLEMENT: 'ok',
  READY: 'ok',
  REVIEW: 'review',
  REVIEWSEC: 'review',
  'REVIEW-SEC': 'review',
  VALIDATE: 'review',
  POSTREVIEW: 'review',
  FIX: 'fix',
  BLOCKED: 'bad',
};

interface TerminalTabProps {
  lane: LaneView;
  sourceLabel: string;
}

/**
 * Read-only, terminal-styled view of the lane's recent results, oldest first (newest at the
 * bottom, scrolled into view). A preview of the per-agent terminal idea: it attaches to no process.
 */
export function TerminalTab({ lane, sourceLabel }: TerminalTabProps) {
  const lines = [...lane.recent].reverse();
  const logRef = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const el = logRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [lane.id]);

  return (
    <div className="gx-term-wrap">
      <div className="gx-term">
        <div className="gx-term__bar" aria-hidden="true">
          <span className="gx-term__dots">
            <i />
            <i />
            <i />
          </span>
          <span className="gx-term__title">
            {lane.laneName} · {lane.projectName}
          </span>
          <span className="gx-term__ro">только чтение</span>
        </div>
        <div className="gx-term__log" ref={logRef} tabIndex={0} role="log" aria-label={`Журнал линии ${lane.title}, только чтение`}>
          <div className="gx-term__comment"># {lane.title} · последние результаты · {sourceLabel}</div>
          {lines.length === 0 ? <div className="gx-term__comment"># табло не прислало результатов</div> : null}
          {lines.map((r, i) => (
            <div key={`${r.at ?? 'x'}-${i}`} className="gx-term__row">
              <span className="gx-term__time">{fmtTime(r.at)}</span>
              <span className={`gx-term__type gx-term__type--${TYPE_TONE[r.type] ?? 'dim'}`}>{RESULT_TAG[r.type] ?? r.type.toLowerCase()}</span>
              <span className="gx-term__text">
                {r.plain}
                {r.durMin !== null ? <span className="gx-term__dur"> · {r.durMin} мин</span> : null}
                {r.ru ? <span className="gx-term__ru">↳ {r.ru}</span> : null}
              </span>
            </div>
          ))}
          <div className="gx-term__comment"># конец журнала · записей: {lines.length}</div>
          <div className="gx-term__prompt-line">
            <span className="gx-term__prompt">›</span>
            <span className="gx-term__cursor" aria-hidden="true" />
          </div>
        </div>
      </div>
      <p className="gx-term__caption">живой терминал появится в разделе «Терминалы»</p>
    </div>
  );
}
