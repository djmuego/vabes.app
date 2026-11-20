import { memo, useSyncExternalStore } from 'react';
import { Handle, Position, type NodeProps } from '@xyflow/react';
import type { BuildingFlowNode } from '../graph';
import { IconPin } from '../icons';
import { getCitySkin, subscribeCitySkin } from '../../live/citySkin';
import { getCityPreferences, subscribeCityPreferences } from '../../live/cityPerformance';
import { ProjectConstruction } from './ProjectConstruction';
import { ProjectDepot } from './ProjectDepot';

const getWorkOnly = () => getCityPreferences().workOnly;

function BuildingNodeView({ data }: NodeProps<BuildingFlowNode>) {
  const { project, pinned } = data;
  const skin = useSyncExternalStore(subscribeCitySkin, getCitySkin, getCitySkin);
  const workOnly = useSyncExternalStore(subscribeCityPreferences, getWorkOnly, getWorkOnly);
  const siteLabel = skin === 'garden' ? 'Ферма проекта' : 'Стройплощадка проекта';
  return (
    <div className="gx-site" data-city-skin={skin} aria-label={`${siteLabel} «${project.name}»`}>
      <Handle type="target" position={Position.Left} id="in-project" isConnectable={false} className="gx-handle" />
      <ProjectConstruction project={project} skin={skin} />
      <ProjectDepot providers={data.depotProviders} />
      {!workOnly && <svg className="gx-site-camp" data-city-camp={project.id} role="img" aria-label="Палатка для отдыха" viewBox="0 0 76 45" fill="none">
        <title>Палатка для отдыха</title>
        <ellipse cx="37" cy="39" rx="33" ry="5" fill="#102920" opacity=".2" />
        <path d="m11 34 23-24 14-5 21 25-22 11z" fill="#597466" stroke="#c3b492" strokeWidth=".9" />
        <path d="m11 34 23-24 13 31z" fill="#789384" stroke="#c3b492" strokeWidth=".9" />
        <path d="m24 36 10-17 8 20z" fill="#314237" />
        <path d="m28 36 7-5 5 7z" fill="#ccb287" />
        <circle className="gx-site-camp__lamp" cx="35" cy="25" r="7" fill="#f3ca7a" />
        <path d="M35 21v5" stroke="#efcd87" strokeLinecap="round" />
        <g className="gx-site-camp__doze" aria-hidden="true" fill="currentColor">
          <text x="55" y="16" fontSize="7">z</text>
          <text x="62" y="10" fontSize="9">z</text>
          <text x="69" y="7" fontSize="10">Z</text>
        </g>
        <path d="m13 34-7 3m57-3 8 2m-23 5 4 3" stroke="#9c917c" strokeLinecap="round" />
      </svg>}
      {pinned ? <span className="gx-pin" data-tip="позиция закреплена"><IconPin size={11} /></span> : null}
    </div>
  );
}

export const BuildingNode = memo(BuildingNodeView);
