import type { StatusView } from '../adapter/types';
import { StatusIcon } from './icons';

export function StatusChip({ status, large = false }: { status: StatusView; large?: boolean }) {
  return (
    <span className={`gx-chip gx-chip--${status.key}${large ? ' gx-chip--lg' : ''}`} data-tip={status.reason}>
      <StatusIcon status={status.key} size={large ? 14 : 12} />
      <span className="gx-chip__label">{status.label}</span>
      <span className="gx-sr">: {status.reason}</span>
    </span>
  );
}

/** Thin daily bar: how much of today's iteration cap the lane has used. */
export function DailyBar({ used, cap, wide = false }: { used: number | null; cap: number | null; wide?: boolean }) {
  if (used === null || cap === null || cap <= 0) {
    return <span className="gx-daily gx-daily--none">сегодня: нет данных</span>;
  }
  const pct = Math.min(100, Math.max(0, Math.round((used / cap) * 100)));
  const full = used >= cap;
  return (
    <span className={`gx-daily${full ? ' gx-daily--full' : ''}${wide ? ' gx-daily--wide' : ''}`}>
      <span className="gx-daily__text">
        сегодня {used} из {cap}
      </span>
      <span className="gx-daily__track" aria-hidden="true">
        <span className="gx-daily__fill" style={{ width: `${pct}%` }} />
      </span>
    </span>
  );
}
