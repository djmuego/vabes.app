export type YardWorker = Readonly<{ id: string; district: string | null }>;
export type YardDemand = Readonly<{ id: string; running: number }>;

export function yardAssignments(
  workers: readonly YardWorker[],
  demand: readonly YardDemand[],
  current: ReadonlyMap<string, string> = new Map(),
): Map<string, string> {
  const quotas = new Map<string, number>();
  let remaining = workers.length;
  // The board orders priority projects first. Give each active site a turn
  // before assigning second and subsequent workers when the roster is full.
  for (let round = 0; round < workers.length && remaining; round++) {
    for (const lot of demand) {
      if (!remaining) break;
      if (!Number.isFinite(lot.running) || Math.floor(lot.running) <= round) continue;
      quotas.set(lot.id, (quotas.get(lot.id) ?? 0) + 1);
      remaining--;
    }
  }

  const assigned = new Map<string, string>();
  const claim = (worker: YardWorker, lot: string) => {
    const quota = quotas.get(lot) ?? 0;
    if (!quota || assigned.has(worker.id)) return;
    assigned.set(worker.id, lot);
    quotas.set(lot, quota - 1);
  };
  for (const worker of workers) {
    const lot = current.get(worker.id);
    if (lot) claim(worker, lot);
  }
  for (const worker of workers) {
    if (worker.district) claim(worker, worker.district);
  }
  for (const lot of demand) {
    for (const worker of workers) claim(worker, lot.id);
  }
  return assigned;
}
