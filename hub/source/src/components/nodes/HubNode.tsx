import { memo, useState } from 'react';
import { Handle, Position, type NodeProps } from '@xyflow/react';
import { fmtNumber } from '../../format';
import { hubNoIterationHint } from '../../adapter/statusAdapter';
import { Avatar, HUB_HERO } from '../Avatar';
import type { HubFlowNode } from '../graph';
import { TeamToggle } from './TeamToggle';
import { IconCpu, IconIdle, IconMemory, IconPin, IconStop, IconWorking } from '../icons';

function HubNodeView({ data }: NodeProps<HubFlowNode>) {
  const { hub, pinned, team } = data;
  const { working, idle, stopped } = hub.counts;
  const noIterationHint = hubNoIterationHint(working, idle);
  const [collapsed, setCollapsed] = useState(() => {
    try { return window.localStorage.getItem('vabes-hub-summary-collapsed') !== '0'; }
    catch { return true; }
  });
  const toggleSummary = () => {
    setCollapsed(previous => {
      const next = !previous;
      try { window.localStorage.setItem('vabes-hub-summary-collapsed', next ? '1' : '0'); }
      catch { /* The control still works when storage is unavailable. */ }
      return next;
    });
  };
  return (
    <div className={`gx-card gx-hub${collapsed ? ' gx-hub--collapsed' : ''}`}>
      <Handle type="source" position={Position.Bottom} id="out-bottom" isConnectable={false} className="gx-handle" />
      <Avatar hero={HUB_HERO} size={collapsed ? 34 : 52} className="gx-avatar--hub" />
      <div className="gx-hub__body">
        <div className="gx-hub__title">{hub.title}</div>
        {collapsed ? <span className="gx-hub__compact-count" aria-label={`В итерации: ${working ?? 'нет данных'}`}>● {working ?? '—'} в работе</span> : null}
        {!collapsed ? <>
        <div className="gx-hub__metrics">
          <span className={`gx-metric${hub.ramLow ? ' gx-metric--warn' : ''}`}>
            <IconMemory size={14} />
            свободно {fmtNumber(hub.ramFreeGB)} из {fmtNumber(hub.ramTotalGB)} ГБ
            {hub.ramLow ? <b className="gx-metric__flag">мало</b> : null}
          </span>
          <span className="gx-metric">
            <IconCpu size={14} />
            ЦП {hub.cpu === null ? '—' : `${Math.round(hub.cpu)}%`}
          </span>
        </div>
        <div className="gx-hub__counts" data-tip="сводка табло: «ждут» включает паузу между итерациями, «остановлены» — HOLD">
          <span className="gx-count gx-count--working">
            <IconWorking size={11} /> в итерации <b>{working ?? '—'}</b>
          </span>
          <span className="gx-count">
            <IconIdle size={12} /> ждут <b>{idle ?? '—'}</b>
          </span>
          <span className="gx-count">
            <IconStop size={12} /> остановлены <b>{stopped ?? '—'}</b>
          </span>
        </div>
        {noIterationHint ? <p className="gx-hub__idle-hint">{noIterationHint}</p> : null}
        <TeamToggle label={hub.title} count={hub.laneIds.length} open={team.expanded} onToggle={team.onToggle} />
        </> : null}
      </div>
      <button type="button" className="gx-hub__collapse nodrag nopan" onClick={(event) => { event.stopPropagation(); toggleSummary(); }}
        aria-label={collapsed ? 'Развернуть сведения Хаба' : 'Свернуть сведения Хаба'} aria-expanded={!collapsed} title={collapsed ? 'Развернуть Хаб' : 'Свернуть Хаб'}>
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={collapsed ? 'm7 10 5 5 5-5' : 'm7 14 5-5 5 5'} /></svg>
      </button>
      {pinned ? (
        <span className="gx-pin" data-tip="позиция закреплена">
          <IconPin size={11} />
        </span>
      ) : null}
    </div>
  );
}

export const HubNode = memo(HubNodeView);
