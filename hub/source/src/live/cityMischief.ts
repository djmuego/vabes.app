import type { CityStyle } from './cityDialogue';

export const CLUB_COMEDY_ACTIONS = ['clubFoam', 'clubCourier'] as const;

/** Club comedy is a bounded leisure activity, never a substitute for a real assignment. */
export function clubComedyAction(input: {
  style: CityStyle; now: number; nextAt: number; ordinal: number; clubVisible: boolean;
  workOnly: boolean; leadAssigned: boolean; partnerAssigned: boolean; freeCount: number;
}): typeof CLUB_COMEDY_ACTIONS[number] | null {
  if (input.style !== 'mischievous' || input.workOnly || !input.clubVisible || input.leadAssigned ||
      input.partnerAssigned || input.freeCount < 2 || input.now < input.nextAt) return null;
  return CLUB_COMEDY_ACTIONS[Math.abs(Math.trunc(input.ordinal)) % CLUB_COMEDY_ACTIONS.length];
}

export function clubComedyCooldown(quiet: boolean): number { return quiet ? 42 : 25; }

export function crewReadableScale(zoom: number): number {
  const safe = Number.isFinite(zoom) && zoom > 0 ? zoom : 1;
  return Math.min(1.55, Math.max(.9, 1 / Math.pow(safe, .58)));
}
