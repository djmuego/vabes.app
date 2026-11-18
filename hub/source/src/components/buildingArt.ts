import type { BuildingStyle, constructionStage } from '../layout/construction';

type StageCode = NonNullable<ReturnType<typeof constructionStage>>['code'];

const images = import.meta.glob<string>('../assets/construction/*.webp', {
  eager: true,
  query: '?inline',
  import: 'default',
});

export function buildingArt(style: BuildingStyle, stage: StageCode): string | undefined {
  return images[`../assets/construction/${style}-${stage}.webp`];
}
