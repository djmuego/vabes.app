import { memo } from 'react';
import { Handle, Position, type NodeProps } from '@xyflow/react';
import type { ProjectFlowNode } from '../graph';
import { IconHelp, IconPin, IconRelease, IconStar, IconWorking } from '../icons';

function ProjectNodeView({ data }: NodeProps<ProjectFlowNode>) {
  const { project, pinned } = data;
  const latest = project.whatsNew[0];
  const lanes = project.laneIds.length;
  return (
    <div className={`gx-card gx-project${project.priority ? ' gx-project--priority' : ''}`}>
      <Handle type="target" position={Position.Top} id="in-top" isConnectable={false} className="gx-handle" />
      <Handle type="source" position={Position.Bottom} id="out-tree" isConnectable={false} className="gx-handle gx-handle--tree" />
      <div className="gx-project__head">
        <span className="gx-project__name">{project.name}</span>
        {project.priority ? (
          <span className="gx-tag gx-tag--priority">
            <IconStar size={11} /> приоритет №1
          </span>
        ) : null}
        <span className="gx-spacer" />
        <span className="gx-tag gx-tag--quiet" data-tip="прогноз готовности появится (G18)">
          Готовность: —
        </span>
      </div>
      <div className="gx-project__line gx-project__goal">{project.goal || 'цель не указана'}</div>
      {project.blockerShort ? (
        <div className="gx-project__line gx-project__blocker">
          <IconHelp size={13} />
          <span className="gx-ellipsis">{project.blockerShort}</span>
        </div>
      ) : null}
      <div className="gx-project__line gx-project__new">
        <span className="gx-project__new-label">новое:</span>{' '}
        {latest ? latest.text : <span className="gx-dim">пока ничего</span>}
      </div>
      <div className="gx-project__badges">
        <span className={`gx-badge${project.inIterationCount > 0 ? ' gx-badge--working' : ''}`}>
          <IconWorking size={10} /> в итерации {project.inIterationCount} из {lanes}
        </span>
        {project.release ? (
          <span className="gx-badge gx-badge--release">
            <IconRelease size={12} /> идёт выпуск {project.release.rc}
          </span>
        ) : null}
      </div>
      {pinned ? (
        <span className="gx-pin" data-tip="позиция закреплена">
          <IconPin size={11} />
        </span>
      ) : null}
    </div>
  );
}

export const ProjectNode = memo(ProjectNodeView);
