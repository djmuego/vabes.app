/** Decorative delivery cadence. It never changes project or lane state. */
export function truckDeliveryDue(input: {
  construction: boolean; active: boolean; readiness: number | null; warehouse: boolean;
  workIndex: number; now: number; nextGlobal: number; nextProject: number; busy: boolean;
}): boolean {
  return input.construction && input.active && input.readiness !== 100 && input.warehouse &&
    input.workIndex >= 2 && (input.nextProject === 0 || input.workIndex % 5 === 2) && !input.busy &&
    input.now >= input.nextGlobal && input.now >= input.nextProject;
}

export function truckDeliveryCooldown(projectId: string): number {
  let phase = 0;
  for (const letter of projectId) phase = (phase * 31 + letter.charCodeAt(0)) >>> 0;
  return 110 + phase % 26;
}
