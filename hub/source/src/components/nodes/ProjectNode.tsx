import { memo } from 'react';
import { Handle, Position, type NodeProps } from '@xyflow/react';
import type { ProjectFlowNode } from '../graph';
import { IconHelp, IconPin, IconRelease, IconStar, IconWorking } from '../icons';
import { readinessPercent } from '../../layout/construction';
import { TeamToggle } from './TeamToggle';

function ProjectNodeView({ data }: NodeProps<ProjectFlowNode>) {
  const { project, pinned, team } = data;
  const latest = project.whatsNew[0];
  const lanes = project.laneIds.length;
  const readiness = project.readiness;
  const readinessText = readiness === null ? null : readinessPercent(readiness);
  const readinessBasis = project.readinessDetails ? 'Расчёт по плану проекта' : 'Оценка из табло';
  return (
    <div className={`gx-card gx-project${project.priority ? ' gx-project--priority' : ''}`}>
      <Handle type="target" position={Position.Top} id="in-top" isConnectable={false} className="gx-handle" />
      <Handle type="source" position={Position.Bottom} id="out-tree" isConnectable={false} className="gx-handle gx-handle--tree" />
      <Handle type="source" position={Position.Right} id="out-building" isConnectable={false} className="gx-handle" />
      <div className="gx-project__head">
        <span className="gx-project__name">{project.name}</span>
        {project.priority ? (
          <span className="gx-tag gx-tag--priority">
            <IconStar size={11} /> приоритет №1
          </span>
        ) : null}
      </div>
      <div className="gx-project__readiness" data-project-readiness={readiness === null ? 'unknown' : 'known'}>
        <div className="gx-project__readiness-line">
          <span title={readinessText ? readinessBasis : undefined}>Готовность проекта</span>
          <strong>{readinessText ?? 'нет данных'}</strong>
        </div>
        {readiness !== null ? (
          <div className="gx-project__readiness-track" role="progressbar" aria-label={`Готовность проекта ${project.name}`} aria-valuenow={readiness} aria-valuemin={0} aria-valuemax={100} aria-valuetext={readinessText ?? undefined}>
            <span className="gx-project__readiness-fill" style={{ width: `${readiness}%` }} />
          </div>
        ) : null}
      </div>
      <div className="gx-project__copy">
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
              <IconRelease size={12} /> <span className="gx-ellipsis">выпуск {project.release.rc}</span>
            </span>
          ) : null}
        </div>
      </div>
      <TeamToggle label={project.name} count={lanes} open={team.expanded} onToggle={team.onToggle} />
      {pinned ? (
        <span className="gx-pin" data-tip="позиция закреплена">
          <IconPin size={11} />
        </span>
      ) : null}
    </div>
  );
}

export const ProjectNode = memo(ProjectNodeView);
