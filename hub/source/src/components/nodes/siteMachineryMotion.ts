import type { BuildingEffect } from '../../live/buildingActivity';

export type SiteMachineMotion = 'rest' | 'service' | 'lift' | 'drill' | 'scan' | 'water' | 'plant' | 'trim';

export function siteMachineMotion(garden: boolean, effect?: BuildingEffect, working = false): SiteMachineMotion {
  // Decorative service follows confirmed work, without emitting progress or result events.
  if (!effect) return working ? 'service' : 'rest';
  if (garden) {
    if (effect === 'watering') return 'water';
    if (effect === 'feeding') return 'plant';
    if (effect === 'pruning') return 'trim';
    if (effect === 'scan' || effect === 'test') return 'scan';
    return 'rest';
  }
  if (effect === 'delivery' || effect === 'assembly' || effect === 'fabricate' || effect === 'masonry') return 'lift';
  if (effect === 'drill' || effect === 'repair' || effect === 'strike') return 'drill';
  if (effect === 'scan' || effect === 'test' || effect === 'code') return 'scan';
  return 'rest';
}

export function siteMachineIdentity(projectId: string) {
  let hash = 2166136261;
  for (const character of projectId) hash = Math.imul(hash ^ character.charCodeAt(0), 16777619) >>> 0;
  return {
    crane: hash % 2 === 0,
    duration: 1.65 + (hash % 5) * .12,
    serviceDuration: 16 + (hash % 7),
    serviceDelay: -((hash >>> 6) % 140) / 10,
  };
}
