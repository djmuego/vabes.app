import { useSyncExternalStore, type CSSProperties } from 'react';
import type { ProjectView } from '../../adapter/types';
import { constructionStage, projectBuildingVariant, readinessLabel, readinessPercent, recommendedBuildingStyle, siteMachineGrowth } from '../../layout/construction';
import { readBuildingStyle, subscribeBuildingStyles } from '../../persistence/buildingStyleStore';
import { buildingArt } from '../buildingArt';
import type { CitySkin } from '../../live/citySkin';
import { BuildingActivity } from './BuildingActivity';
import { ProjectGarden } from './ProjectGarden';
import { gardenStage, gardenStageLabel, recommendedGardenStyle } from '../../layout/garden';
import { readGardenStyle, subscribeGardenStyles } from '../../persistence/gardenStyleStore';
import { getFarmAudience, resolveGardenStyle, subscribeFarmAudience } from '../../persistence/farmAudience';
import { ProjectPlaque } from './ProjectPlaque';
import '../../styles/construction.css';

function Blueprint() {
  return (
    <svg aria-hidden="true" viewBox="0 0 104 65" fill="none">
      <path d="M9 42 52 23 95 42 52 61Z" fill="currentColor" fillOpacity=".05" />
      <path d="M9 42 52 23 95 42 52 61ZM23 48l43-19M37 55l43-19M23 36l43 19M37 30l43 19"
        stroke="currentColor" strokeOpacity=".28" strokeDasharray="2 3" />
      <path d="M33 32V19l19-8 19 8v13l-19 8zM33 19l19 8 19-8M52 27v13"
        stroke="currentColor" strokeOpacity=".55" strokeDasharray="3 2" strokeLinejoin="round" />
    </svg>
  );
}

export function ProjectConstruction({ project, skin }: { project: ProjectView; skin: CitySkin }) {
  const readiness = project.readiness;
  const stage = constructionStage(readiness);
  const style = useSyncExternalStore(subscribeBuildingStyles, () => readBuildingStyle(project.id));
  const original = projectBuildingVariant(project.key);
  const garden = skin === 'garden';
  const savedPlant = useSyncExternalStore(subscribeGardenStyles, () => readGardenStyle(project.id));
  const audience = useSyncExternalStore(subscribeFarmAudience, getFarmAudience, () => 'unknown' as const);
  const plant = resolveGardenStyle(savedPlant ?? recommendedGardenStyle(project.laneIds.length), audience);
  const growthStage = gardenStage(readiness, plant);
  const variant = style ?? recommendedBuildingStyle(project.key, project.laneIds.length);
  const planned = !garden && !stage;
  const stageLabel = garden
    ? gardenStageLabel(growthStage, plant)
    : stage?.label ?? 'Эскиз · стадия неизвестна';
  const growth = {
    '--site-growth': readiness === null ? 1 : .77 + readiness * .0023,
    '--site-machine-growth': siteMachineGrowth(readiness),
  } as CSSProperties;
  const src = garden ? undefined : stage
    ? buildingArt(variant, stage.code) ?? buildingArt(original, stage.code)
    : buildingArt(variant, '05');
  return (
    <div className="gx-construction" data-project-key={project.key} data-building={garden ? plant : variant} data-construction-stage={(garden ? growthStage : stage?.code) ?? 'unknown'} style={growth}>
      <div className="gx-construction__heading" title={readinessLabel(readiness)}>
        <span>{stageLabel}</span>
        {readiness !== null ? <b>{readinessPercent(readiness)}</b> : null}
      </div>
      {readiness !== null ? (
        <progress className="gx-construction__meter" max={100} value={readiness} aria-label="Готовность проекта" />
      ) : null}
      <ProjectPlaque key={project.id} projectId={project.id} projectName={project.name} />
      <BuildingActivity key={skin} projectId={project.id} garden={garden} working={Number.isFinite(project.inIterationCount) && project.inIterationCount > 0}>
        {garden ? <ProjectGarden stage={growthStage} variant={plant} readiness={readiness} />
          : src ? <img className={planned ? 'gx-construction__planned' : undefined} src={src} alt="" draggable={false} /> : <Blueprint />}
      </BuildingActivity>
    </div>
  );
}
