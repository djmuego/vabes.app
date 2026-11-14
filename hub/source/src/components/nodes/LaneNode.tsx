import { memo } from 'react';
import { Handle, Position, type NodeProps } from '@xyflow/react';
import { agoText } from '../../adapter/statusAdapter';
import { Avatar } from '../Avatar';
import type { LaneFlowNode } from '../graph';
import { IconPin } from '../icons';
import { DailyBar, StatusChip } from '../StatusChip';

function LaneNodeView({ data }: NodeProps<LaneFlowNode>) {
  const { lane, now, pinned } = data;
  const last = lane.last;
  return (
    <div className={`gx-card gx-lane gx-lane--${lane.status.key}`}>
      <Handle type="target" position={Position.Left} id="in-left" isConnectable={false} className="gx-handle" />
      <Handle type="target" position={Position.Right} id="in-right" isConnectable={false} className="gx-handle" />
      <Avatar hero={lane.hero} size={44} className="gx-lane__avatar" />
      <div className="gx-lane__title">{lane.title}</div>
      <div className="gx-lane__row">
        <StatusChip status={lane.status} />
        <DailyBar used={lane.capUsed} cap={lane.cap} />
      </div>
      <div className="gx-lane__last">
        <span className="gx-ellipsis">
          <span className="gx-lane__last-label">последнее:</span> {last ? last.line : 'нет данных'}
        </span>
        {last ? <span className="gx-lane__ago">· {agoText(last.at, now)}</span> : null}
      </div>
      {pinned ? (
        <span className="gx-pin" data-tip="позиция закреплена">
          <IconPin size={11} />
        </span>
      ) : null}
    </div>
  );
}

export const LaneNode = memo(LaneNodeView);
