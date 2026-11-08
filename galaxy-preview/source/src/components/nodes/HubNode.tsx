import { memo } from 'react';
import { Handle, Position, type NodeProps } from '@xyflow/react';
import { fmtNumber } from '../../format';
import { Avatar, HUB_HERO } from '../Avatar';
import type { HubFlowNode } from '../graph';
import { IconCpu, IconIdle, IconMemory, IconPin, IconStop, IconWorking } from '../icons';

function HubNodeView({ data }: NodeProps<HubFlowNode>) {
  const { hub, pinned } = data;
  const { working, idle, stopped } = hub.counts;
  return (
    <div className="gx-card gx-hub">
      <Handle type="source" position={Position.Bottom} id="out-bottom" isConnectable={false} className="gx-handle" />
      <Handle type="source" position={Position.Right} id="out-right" isConnectable={false} className="gx-handle" />
      <Handle type="source" position={Position.Left} id="out-left" isConnectable={false} className="gx-handle" />
      <Avatar hero={HUB_HERO} size={52} className="gx-avatar--hub" />
      <div className="gx-hub__body">
        <div className="gx-hub__title">{hub.title}</div>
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
      </div>
      {pinned ? (
        <span className="gx-pin" data-tip="позиция закреплена">
          <IconPin size={11} />
        </span>
      ) : null}
    </div>
  );
}

export const HubNode = memo(HubNodeView);
